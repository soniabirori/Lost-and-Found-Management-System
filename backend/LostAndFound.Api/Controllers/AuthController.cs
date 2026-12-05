using LostAndFound.Api.Data;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Infrastructure;
using LostAndFound.Api.Models;
using LostAndFound.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

namespace LostAndFound.Api.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private const string RefreshCookie = SessionService.RefreshCookie;
    private const string GenericLoginError = "Invalid email or password.";
    private const int MaxFailedLogins = 5;

    private readonly ApiContext _db;
    private readonly TokenService _tokens;
    private readonly AuditService _audit;
    private readonly SessionService _sessions;

    public AuthController(ApiContext db, TokenService tokens, AuditService audit, SessionService sessions)
    {
        _db = db;
        _tokens = tokens;
        _audit = audit;
        _sessions = sessions;
    }

    // POST api/auth/register
    [HttpPost("register")]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request)
    {
        var result = await _sessions.CreateUserAsync(request.FullName, request.Email, request.Phone, request.Password);
        if (result.User == null) return StatusCode(result.StatusCode, result.Error);
        var user = result.User;

        _audit.Add(user.Id, "register");
        await _db.SaveChangesAsync();
        return await StartSessionAsync(user, mfa: false);
    }

    // POST api/auth/login
    [HttpPost("login")]
    [EnableRateLimiting("auth")]
    public async Task<ActionResult<AuthResponse>> Login(LoginRequest request)
    {
        string email = request.Email.Trim().ToLowerInvariant();
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == email);

        if (user == null)
        {
            PasswordHasher.Hash(request.Password); // same work either way, so timing reveals nothing
            _audit.Add(null, "login-failed", $"unknown email {email}");
            await _db.SaveChangesAsync();
            return Unauthorized(new { message = GenericLoginError });
        }

        bool lockedOut = user.LockoutEndUtc != null && user.LockoutEndUtc > DateTime.UtcNow;
        if (!user.IsActive || lockedOut)
        {
            _audit.Add(user.Id, "login-blocked", lockedOut ? "locked out" : "inactive");
            await _db.SaveChangesAsync();
            return Unauthorized(new { message = GenericLoginError });
        }

        if (!PasswordHasher.Verify(request.Password, user.PasswordHash))
        {
            await RegisterFailureAsync(user, "wrong password");
            return Unauthorized(new { message = GenericLoginError });
        }

        if (user.MfaEnabled)
        {
            if (string.IsNullOrWhiteSpace(request.MfaCode))
                return Ok(new AuthResponse(true, null, 0, null)); // ask the app for the 6-digit code

            if (!Totp.Verify(user.MfaSecret!, request.MfaCode))
            {
                await RegisterFailureAsync(user, "wrong MFA code");
                return Unauthorized(new { message = "Invalid code." });
            }
        }

        user.FailedLoginCount = 0;
        user.LockoutEndUtc = null;
        _audit.Add(user.Id, "login", user.MfaEnabled ? "with MFA" : null);
        await _db.SaveChangesAsync();

        return await StartSessionAsync(user, user.MfaEnabled);
    }

    // POST api/auth/refresh  (uses the HttpOnly cookie, rotates it)
    [HttpPost("refresh")]
    public async Task<ActionResult<AuthResponse>> Refresh()
    {
        if (!Request.Cookies.TryGetValue(RefreshCookie, out string? raw) || string.IsNullOrEmpty(raw))
            return Unauthorized(new { message = "Not signed in." });

        var token = await _tokens.ValidateRefreshTokenAsync(raw);
        if (token?.User == null || !token.User.IsActive)
        {
            DeleteRefreshCookie();
            return Unauthorized(new { message = "Session expired. Please sign in again." });
        }

        token.RevokedAt = DateTime.UtcNow; // rotation: the old token can never be used again
        await _db.SaveChangesAsync();

        return await StartSessionAsync(token.User, token.IsMfaSession);
    }

    // POST api/auth/logout
    [HttpPost("logout")]
    public async Task<IActionResult> Logout()
    {
        if (Request.Cookies.TryGetValue(RefreshCookie, out string? raw) && !string.IsNullOrEmpty(raw))
            await _tokens.RevokeAsync(raw);

        DeleteRefreshCookie();

        int? userId = User.GetUserId();
        if (userId != null)
        {
            _audit.Add(userId, "logout");
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }

    // GET api/auth/me
    [Authorize]
    [HttpGet("me")]
    public async Task<ActionResult<MeDto>> Me()
    {
        var user = await CurrentUserAsync();
        if (user == null) return Unauthorized();
        return ToMe(user);
    }

    // PUT api/auth/me  (name and phone)
    [Authorize]
    [HttpPut("me")]
    public async Task<ActionResult<MeDto>> UpdateProfile(UpdateProfileRequest request)
    {
        var user = await CurrentUserAsync();
        if (user == null) return Unauthorized();

        user.FullName = request.FullName.Trim();
        user.Phone = string.IsNullOrWhiteSpace(request.Phone) ? null : request.Phone.Trim();
        _audit.Add(user.Id, "profile-updated");
        await _db.SaveChangesAsync();
        return ToMe(user);
    }

    // PUT api/auth/me/preferences  (accessibility: theme + text size)
    [Authorize]
    [HttpPut("me/preferences")]
    public async Task<ActionResult<MeDto>> UpdatePreferences(PreferencesRequest request)
    {
        var user = await CurrentUserAsync();
        if (user == null) return Unauthorized();

        user.Theme = request.Theme;
        user.TextScale = request.TextScale;
        await _db.SaveChangesAsync();
        return ToMe(user);
    }

    // POST api/auth/mfa/setup  -> secret + otpauth link for the authenticator app
    [Authorize]
    [HttpPost("mfa/setup")]
    public async Task<ActionResult<MfaSetupResponse>> SetupMfa()
    {
        var user = await CurrentUserAsync();
        if (user == null) return Unauthorized();
        if (user.MfaEnabled) return Conflict(new { message = "MFA is already on." });

        user.MfaSecret = Totp.GenerateSecret();
        await _db.SaveChangesAsync();
        return new MfaSetupResponse(user.MfaSecret, Totp.BuildUri(user.MfaSecret, user.Email));
    }

    // POST api/auth/mfa/enable  -> confirm with the first code
    [Authorize]
    [HttpPost("mfa/enable")]
    public async Task<ActionResult<AuthResponse>> EnableMfa(MfaCodeRequest request)
    {
        var user = await CurrentUserAsync();
        if (user == null) return Unauthorized();
        if (user.MfaSecret == null) return BadRequest(new { message = "Start MFA setup first." });
        if (!Totp.Verify(user.MfaSecret, request.Code)) return BadRequest(new { message = "Invalid code." });

        user.MfaEnabled = true;
        _audit.Add(user.Id, "mfa-enabled");
        await _db.SaveChangesAsync();

        // Start a fresh MFA session straight away
        if (Request.Cookies.TryGetValue(RefreshCookie, out string? raw) && !string.IsNullOrEmpty(raw))
            await _tokens.RevokeAsync(raw);
        return await StartSessionAsync(user, mfa: true);
    }

    // ---------- helpers ----------

    private async Task RegisterFailureAsync(User user, string reason)
    {
        user.FailedLoginCount++;
        if (user.FailedLoginCount >= MaxFailedLogins)
        {
            user.LockoutEndUtc = DateTime.UtcNow.AddMinutes(15);
            user.FailedLoginCount = 0;
            _audit.Add(user.Id, "account-locked", "too many failed attempts");
        }
        _audit.Add(user.Id, "login-failed", reason);
        await _db.SaveChangesAsync();
    }

    private async Task<User?> CurrentUserAsync()
    {
        int? id = User.GetUserId();
        return id == null ? null : await _db.Users.FirstOrDefaultAsync(u => u.Id == id && u.IsActive);
    }

    private Task<AuthResponse> StartSessionAsync(User user, bool mfa) => _sessions.StartSessionAsync(user, mfa);
    private void DeleteRefreshCookie() => _sessions.DeleteRefreshCookie();
    private static MeDto ToMe(User u) => SessionService.ToMe(u);
}

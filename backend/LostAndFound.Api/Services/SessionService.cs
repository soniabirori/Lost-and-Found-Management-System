using LostAndFound.Api.Data;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace LostAndFound.Api.Services;

// Shared by AuthController and the guest "report + create account" flow.
public class SessionService
{
    public const string RefreshCookie = "lf_refresh";

    private readonly ApiContext _db;
    private readonly TokenService _tokens;
    private readonly IHttpContextAccessor _http;

    public SessionService(ApiContext db, TokenService tokens, IHttpContextAccessor http)
    {
        _db = db;
        _tokens = tokens;
        _http = http;
    }

    public record CreateUserResult(User? User, int StatusCode, object? Error);

    public async Task<CreateUserResult> CreateUserAsync(string fullName, string email, string? phone, string password)
    {
        string normalizedEmail = email.Trim().ToLowerInvariant();

        var problems = PasswordPolicy.Validate(password, normalizedEmail, fullName);
        if (problems.Count > 0)
            return new(null, 400, new { message = "Please choose a stronger password.", errors = new { Password = problems } });

        if (await _db.Users.AnyAsync(u => u.Email == normalizedEmail))
            return new(null, 409, new { message = "An account with this email already exists. Please sign in." });

        var user = new User
        {
            FullName = fullName.Trim(),
            Email = normalizedEmail,
            Phone = string.IsNullOrWhiteSpace(phone) ? null : phone.Trim(),
            PasswordHash = PasswordHasher.Hash(password)
        };
        _db.Users.Add(user);
        await _db.SaveChangesAsync();
        return new(user, 200, null);
    }

    public async Task<AuthResponse> StartSessionAsync(User user, bool mfa)
    {
        var (raw, expires) = await _tokens.IssueRefreshTokenAsync(user.Id, mfa);

        _http.HttpContext!.Response.Cookies.Append(RefreshCookie, raw, new CookieOptions
        {
            HttpOnly = true,               // JavaScript can't read it
            Secure = true,                 // HTTPS only
            SameSite = SameSiteMode.Strict,
            Path = "/api/auth",            // only sent to the auth endpoints
            Expires = expires
        });

        return new AuthResponse(false, _tokens.CreateAccessToken(user, mfa), _tokens.AccessTokenSeconds, ToMe(user));
    }

    public void DeleteRefreshCookie() =>
        _http.HttpContext!.Response.Cookies.Delete(RefreshCookie,
            new CookieOptions { Path = "/api/auth", Secure = true, SameSite = SameSiteMode.Strict });

    public static MeDto ToMe(User u) => new(
        u.Id, u.FullName, u.Email, u.Phone, u.MfaEnabled, u.Theme, u.TextScale,
        CanModerate: u.AccessLevel == AccessLevel.Elevated);
}

using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using LostAndFound.Api.Data;
using LostAndFound.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace LostAndFound.Api.Services;

public class JwtOptions
{
    public string Issuer { get; set; } = "LostAndFound.Api";
    public string Audience { get; set; } = "LostAndFound.Client";
    public string Key { get; set; } = "";
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 7;
}

// Short-lived access token (JWT, 15 min) + long-lived refresh token (7 days)
// kept in an HttpOnly cookie and rotated on every use.
public class TokenService
{
    private readonly JwtOptions _options;
    private readonly ApiContext _db;

    public TokenService(IOptions<JwtOptions> options, ApiContext db)
    {
        _options = options.Value;
        _db = db;
    }

    public int AccessTokenSeconds => _options.AccessTokenMinutes * 60;

    // The token carries ONLY the user id (and whether MFA was used).
    // No name, email or access level, so nothing sensitive is exposed.
    public string CreateAccessToken(User user, bool mfa)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, user.Id.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString("N"))
        };
        if (mfa) claims.Add(new Claim(JwtRegisteredClaimNames.Amr, "mfa"));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.Key));
        var now = DateTime.UtcNow;

        var descriptor = new SecurityTokenDescriptor
        {
            Issuer = _options.Issuer,
            Audience = _options.Audience,
            Subject = new ClaimsIdentity(claims),
            NotBefore = now,
            IssuedAt = now,
            Expires = now.AddMinutes(_options.AccessTokenMinutes),
            SigningCredentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256)
        };

        return new JsonWebTokenHandler().CreateToken(descriptor);
    }

    public async Task<(string Token, DateTime ExpiresAt)> IssueRefreshTokenAsync(int userId, bool mfa)
    {
        string raw = Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(64));
        var expires = DateTime.UtcNow.AddDays(_options.RefreshTokenDays);

        _db.RefreshTokens.Add(new RefreshToken
        {
            UserId = userId,
            TokenHash = Hash(raw),
            IsMfaSession = mfa,
            ExpiresAt = expires
        });
        await _db.SaveChangesAsync();
        return (raw, expires);
    }

    // Returns the token row if valid. If a revoked token is reused (possible theft),
    // every session of that user is revoked.
    public async Task<RefreshToken?> ValidateRefreshTokenAsync(string raw)
    {
        string hash = Hash(raw);
        var token = await _db.RefreshTokens.Include(r => r.User).FirstOrDefaultAsync(r => r.TokenHash == hash);
        if (token == null) return null;

        if (token.RevokedAt != null)
        {
            await RevokeAllAsync(token.UserId);
            return null;
        }
        return token.IsActive ? token : null;
    }

    public async Task RevokeAsync(string raw)
    {
        string hash = Hash(raw);
        var token = await _db.RefreshTokens.FirstOrDefaultAsync(r => r.TokenHash == hash);
        if (token != null && token.RevokedAt == null)
        {
            token.RevokedAt = DateTime.UtcNow;
            await _db.SaveChangesAsync();
        }
    }

    public async Task RevokeAllAsync(int userId)
    {
        await _db.RefreshTokens
            .Where(r => r.UserId == userId && r.RevokedAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(r => r.RevokedAt, (DateTime?)DateTime.UtcNow));
    }

    private static string Hash(string raw) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(raw)));
}

using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace LostAndFound.Api.Infrastructure;

public static class UserExtensions
{
    public static int? GetUserId(this ClaimsPrincipal user) =>
        int.TryParse(user.FindFirstValue(JwtRegisteredClaimNames.Sub), out int id) ? id : null;

    public static bool UsedMfa(this ClaimsPrincipal user) =>
        user.HasClaim(JwtRegisteredClaimNames.Amr, "mfa");
}

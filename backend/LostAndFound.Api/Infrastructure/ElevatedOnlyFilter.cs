using LostAndFound.Api.Data;
using LostAndFound.Api.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace LostAndFound.Api.Infrastructure;

// Protects the moderation endpoints without revealing that they exist:
// anyone who is not an elevated user, signed in WITH MFA, gets a plain 404.
public class ElevatedOnlyFilter : IAsyncActionFilter
{
    private readonly ApiContext _db;
    private readonly IMemoryCache _cache;

    public ElevatedOnlyFilter(ApiContext db, IMemoryCache cache)
    {
        _db = db;
        _cache = cache;
    }

    public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
    {
        var user = context.HttpContext.User;
        int? userId = user.GetUserId();

        if (userId == null || !user.UsedMfa())
        {
            context.Result = new NotFoundResult();
            return;
        }

        var level = await _cache.GetOrCreateAsync($"level:{userId}", async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromMinutes(2);
            return await _db.Users
                .Where(u => u.Id == userId && u.IsActive)
                .Select(u => (AccessLevel?)u.AccessLevel)
                .FirstOrDefaultAsync();
        });

        if (level != AccessLevel.Elevated)
        {
            context.Result = new NotFoundResult();
            return;
        }

        await next();
    }
}

using LostAndFound.Api.Data;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Models;
using LostAndFound.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace LostAndFound.Api.Controllers;

[ApiController]
[Route("api")]
public class HomeController : ControllerBase
{
    private readonly ApiContext _db;
    private readonly IMemoryCache _cache;
    private readonly CacheVersion _version;

    public HomeController(ApiContext db, IMemoryCache cache, CacheVersion version)
    {
        _db = db;
        _cache = cache;
        _version = version;
    }

    // GET api/home -> statistics + 6 newest items in ONE request (one request per screen)
    [HttpGet("home")]
    public async Task<ActionResult<HomeDto>> Home()
    {
        var home = await _cache.GetOrCreateAsync($"home:{_version.Items}", async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(60);

            var counts = await _db.Items
                .GroupBy(i => new { i.Type, i.Status })
                .Select(g => new { g.Key.Type, g.Key.Status, Count = g.Count() })
                .ToListAsync();

            var stats = new StatsDto(
                OpenLost: counts.Where(c => c.Type == ItemType.Lost && c.Status == ItemStatus.Open).Sum(c => c.Count),
                OpenFound: counts.Where(c => c.Type == ItemType.Found && c.Status == ItemStatus.Open).Sum(c => c.Count),
                Returned: counts.Where(c => c.Status == ItemStatus.Returned).Sum(c => c.Count),
                Members: await _db.Users.CountAsync(u => u.IsActive));

            var recent = await _db.Items.AsNoTracking()
                .Where(i => i.Status == ItemStatus.Open)
                .OrderByDescending(i => i.CreatedAt)
                .Take(6)
                .Select(ItemMapping.ToDto)
                .ToListAsync();

            return new HomeDto(stats, recent);
        });

        return home!;
    }

    // GET api/meta -> categories, allowed dates, password length.
    // The browser caches it for an hour, so dropdowns never call the backend.
    [HttpGet("meta")]
    [ResponseCache(Duration = 3600, Location = ResponseCacheLocation.Any)]
    public ActionResult<MetaDto> Meta() =>
        new MetaDto(Catalog.Categories, Catalog.MinEventDate, Catalog.MaxEventDate, PasswordPolicy.MinLength);
}

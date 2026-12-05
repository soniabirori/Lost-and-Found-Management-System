using LostAndFound.Api.Data;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Infrastructure;
using LostAndFound.Api.Models;
using LostAndFound.Api.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace LostAndFound.Api.Controllers;

// Moderation for privileged users. Hidden: anyone else gets 404, as if it didn't exist.
// Requires an elevated account that signed in with MFA.
[ApiController]
[Route("api/manage")]
[ServiceFilter(typeof(ElevatedOnlyFilter))]
[ApiExplorerSettings(IgnoreApi = true)] // not listed in Swagger either
public class ManageController : ControllerBase
{
    private readonly ApiContext _db;
    private readonly AuditService _audit;
    private readonly PhotoStorage _photos;
    private readonly CacheVersion _version;
    private readonly IMemoryCache _cache;

    public ManageController(ApiContext db, AuditService audit, PhotoStorage photos, CacheVersion version, IMemoryCache cache)
    {
        _db = db;
        _audit = audit;
        _photos = photos;
        _version = version;
        _cache = cache;
    }

    [HttpGet("overview")]
    public async Task<OverviewDto> Overview()
    {
        var since = DateTime.UtcNow.Date;
        return new OverviewDto(
            await _db.Users.CountAsync(),
            await _db.Items.CountAsync(),
            await _db.Items.CountAsync(i => i.Status == ItemStatus.Open),
            await _db.Items.CountAsync(i => i.Status == ItemStatus.Returned),
            await _db.Messages.CountAsync(),
            await _db.AuditLogs.CountAsync(a => a.Action == "login-failed" && a.CreatedAt >= since));
    }

    [HttpGet("users")]
    public async Task<List<ManagedUserDto>> Users([FromQuery] string? search)
    {
        var query = _db.Users.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(u => u.FullName.Contains(search) || u.Email.Contains(search));

        return await query
            .OrderByDescending(u => u.CreatedAt)
            .Take(200)
            .Select(u => new ManagedUserDto(u.Id, u.FullName, u.Email, u.IsActive, u.MfaEnabled, u.Items.Count, u.CreatedAt))
            .ToListAsync();
    }

    [HttpPatch("users/{id:int}/active")]
    public async Task<IActionResult> SetActive(int id, SetActiveRequest request)
    {
        int me = User.GetUserId()!.Value;
        if (id == me) return BadRequest(new { message = "You can't change your own account here." });

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == id);
        if (user == null) return NotFound();

        user.IsActive = request.IsActive;
        if (!request.IsActive)
        {
            await _db.RefreshTokens.Where(r => r.UserId == id && r.RevokedAt == null)
                .ExecuteUpdateAsync(s => s.SetProperty(r => r.RevokedAt, (DateTime?)DateTime.UtcNow));
        }
        _audit.Add(me, request.IsActive ? "user-activated" : "user-deactivated", $"user #{id}");
        await _db.SaveChangesAsync();
        _cache.Remove($"level:{id}");
        return NoContent();
    }

    [HttpGet("items")]
    public async Task<List<ItemDto>> Items([FromQuery] string? search)
    {
        var query = _db.Items.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(i => i.Title.Contains(search) || i.Location.Contains(search));

        return await query.OrderByDescending(i => i.CreatedAt).Take(200).Select(ItemMapping.ToDto).ToListAsync();
    }

    [HttpDelete("items/{id:int}")]
    public async Task<IActionResult> RemoveItem(int id)
    {
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == id);
        if (item == null) return NotFound();

        _db.Items.Remove(item);
        _audit.Add(User.GetUserId(), "item-removed-by-moderator", $"#{item.Id} {item.Title}");
        await _db.SaveChangesAsync();
        _photos.Delete(item.PhotoPath);
        _version.BumpItems();
        return NoContent();
    }

    [HttpGet("audit")]
    public async Task<List<AuditDto>> Audit([FromQuery] int take = 100)
    {
        take = Math.Clamp(take, 1, 500);
        return await _db.AuditLogs.AsNoTracking()
            .OrderByDescending(a => a.CreatedAt)
            .Take(take)
            .Select(a => new AuditDto(a.Id, a.UserId, a.Action, a.Details, a.IpAddress, a.CreatedAt))
            .ToListAsync();
    }
}

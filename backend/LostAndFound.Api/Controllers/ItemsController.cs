using LostAndFound.Api.Data;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Infrastructure;
using LostAndFound.Api.Models;
using LostAndFound.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Caching.Memory;

namespace LostAndFound.Api.Controllers;

[ApiController]
[Route("api/items")]
public class ItemsController : ControllerBase
{
    private const long MaxRequestBytes = 6 * 1024 * 1024;

    private readonly ApiContext _db;
    private readonly PhotoStorage _photos;
    private readonly AuditService _audit;
    private readonly SessionService _sessions;
    private readonly IMemoryCache _cache;
    private readonly CacheVersion _version;

    public ItemsController(ApiContext db, PhotoStorage photos, AuditService audit,
        SessionService sessions, IMemoryCache cache, CacheVersion version)
    {
        _db = db;
        _photos = photos;
        _audit = audit;
        _sessions = sessions;
        _cache = cache;
        _version = version;
    }

    // GET api/items?search=&type=&category=&status=Open&page=1&pageSize=12
    // Results are cached for 30 s and thrown away as soon as any item changes.
    [HttpGet]
    public async Task<ActionResult<PagedResult<ItemDto>>> Search([FromQuery] ItemQuery q)
    {
        string search = (q.Search ?? "").Trim();
        if (search.Length > 100) search = search[..100];
        string status = q.Status is "Returned" or "All" ? q.Status : "Open";

        string key = $"items:{_version.Items}:{search.ToLowerInvariant()}:{q.Type}:{q.Category}:{status}:{q.Page}:{q.PageSize}";

        var result = await _cache.GetOrCreateAsync(key, async entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = TimeSpan.FromSeconds(30);

            var query = _db.Items.AsNoTracking();

            if (search.Length > 0)
                query = query.Where(i => i.Title.Contains(search)
                                      || (i.Description != null && i.Description.Contains(search))
                                      || i.Location.Contains(search));
            if (q.Type != null) query = query.Where(i => i.Type == q.Type);
            if (!string.IsNullOrWhiteSpace(q.Category)) query = query.Where(i => i.Category == q.Category);
            if (status == "Open") query = query.Where(i => i.Status == ItemStatus.Open);
            if (status == "Returned") query = query.Where(i => i.Status == ItemStatus.Returned);

            int total = await query.CountAsync();
            var items = await query
                .OrderByDescending(i => i.CreatedAt)
                .Skip((q.Page - 1) * q.PageSize)
                .Take(q.PageSize)
                .Select(ItemMapping.ToDto)
                .ToListAsync();

            return new PagedResult<ItemDto>(items, total, q.Page, q.PageSize);
        });

        return result!;
    }

    // GET api/items/5
    [HttpGet("{id:int}")]
    public async Task<ActionResult<ItemDetailDto>> Get(int id)
    {
        var item = await _db.Items.AsNoTracking().Where(i => i.Id == id).Select(ItemMapping.ToDto).FirstOrDefaultAsync();
        if (item == null) return NotFound();

        int? userId = User.GetUserId();
        int ownerId = await _db.Items.Where(i => i.Id == id).Select(i => i.UserId).FirstAsync();
        bool isOwner = userId == ownerId;
        bool canContact = userId != null && !isOwner && item.Status == ItemStatus.Open;

        return new ItemDetailDto(item, isOwner, canContact);
    }

    // GET api/items/mine
    [Authorize]
    [HttpGet("mine")]
    public async Task<ActionResult<List<ItemDto>>> Mine()
    {
        int userId = User.GetUserId()!.Value;
        return await _db.Items.AsNoTracking()
            .Where(i => i.UserId == userId)
            .OrderByDescending(i => i.CreatedAt)
            .Select(ItemMapping.ToDto)
            .ToListAsync();
    }

    // POST api/items  (multipart/form-data, photo optional)
    [Authorize]
    [HttpPost]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<ItemDto>> Create([FromForm] ItemFormRequest request)
    {
        if (!ValidateItem(request)) return ValidationProblem(ModelState);

        int userId = User.GetUserId()!.Value;
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Id == userId && u.IsActive);
        if (user == null) return Unauthorized();

        var (item, error) = await BuildItemAsync(request, userId);
        if (item == null) return BadRequest(new { message = error });

        _db.Items.Add(item);
        await _db.SaveChangesAsync();
        _audit.Add(userId, "item-created", $"#{item.Id} {item.Type} {item.Title}");
        await _db.SaveChangesAsync();
        _version.BumpItems();

        return CreatedAtAction(nameof(Get), new { id = item.Id }, ItemMapping.Map(item, user.FullName));
    }

    // POST api/items/guest  -> report first, create the account in the same step
    [HttpPost("guest")]
    [EnableRateLimiting("auth")]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<GuestReportResponse>> CreateAsGuest([FromForm] GuestReportRequest request)
    {
        if (!ValidateItem(request)) return ValidationProblem(ModelState);

        await using var transaction = await _db.Database.BeginTransactionAsync();

        var created = await _sessions.CreateUserAsync(request.FullName, request.Email, request.Phone, request.Password);
        if (created.User == null) return StatusCode(created.StatusCode, created.Error);

        var (item, error) = await BuildItemAsync(request, created.User.Id);
        if (item == null) return BadRequest(new { message = error });

        _db.Items.Add(item);
        _audit.Add(created.User.Id, "register", "while reporting an item");
        await _db.SaveChangesAsync();
        _audit.Add(created.User.Id, "item-created", $"#{item.Id} {item.Type} {item.Title}");
        await _db.SaveChangesAsync();
        await transaction.CommitAsync();
        _version.BumpItems();

        var auth = await _sessions.StartSessionAsync(created.User, mfa: false);
        return new GuestReportResponse(auth, ItemMapping.Map(item, created.User.FullName));
    }

    // PUT api/items/5  (owner only)
    [Authorize]
    [HttpPut("{id:int}")]
    [RequestSizeLimit(MaxRequestBytes)]
    public async Task<ActionResult<ItemDto>> Update(int id, [FromForm] ItemFormRequest request)
    {
        if (!ValidateItem(request)) return ValidationProblem(ModelState);

        int userId = User.GetUserId()!.Value;
        var item = await _db.Items.Include(i => i.User).FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);
        if (item == null) return NotFound(); // not found OR not yours: same answer

        string? oldPhoto = item.PhotoPath;
        string? newPhoto = null;
        if (request.Photo != null)
        {
            var (path, error) = await _photos.SaveAsync(request.Photo);
            if (path == null) return BadRequest(new { message = error });
            newPhoto = path;
        }

        item.Type = request.Type!.Value;
        item.Title = request.Title.Trim();
        item.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        item.Category = request.Category;
        item.Location = request.Location.Trim();
        item.EventDate = request.EventDate!.Value;
        if (newPhoto != null) item.PhotoPath = newPhoto;
        else if (request.RemovePhoto) item.PhotoPath = null;
        item.UpdatedAt = DateTime.UtcNow;

        _audit.Add(userId, "item-updated", $"#{item.Id}");
        await _db.SaveChangesAsync();
        if (oldPhoto != item.PhotoPath) _photos.Delete(oldPhoto);
        _version.BumpItems();

        return ItemMapping.Map(item, item.User!.FullName);
    }

    // PATCH api/items/5/status  { "status": "Returned" }  (owner only)
    [Authorize]
    [HttpPatch("{id:int}/status")]
    public async Task<IActionResult> SetStatus(int id, StatusRequest request)
    {
        int userId = User.GetUserId()!.Value;
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);
        if (item == null) return NotFound();

        item.Status = request.Status!.Value;
        item.UpdatedAt = DateTime.UtcNow;
        _audit.Add(userId, "item-status", $"#{item.Id} -> {item.Status}");
        await _db.SaveChangesAsync();
        _version.BumpItems();
        return NoContent();
    }

    // DELETE api/items/5  (owner only; its messages are deleted by the database cascade)
    [Authorize]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        int userId = User.GetUserId()!.Value;
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == id && i.UserId == userId);
        if (item == null) return NotFound();

        _db.Items.Remove(item);
        _audit.Add(userId, "item-deleted", $"#{item.Id} {item.Title}");
        await _db.SaveChangesAsync();
        _photos.Delete(item.PhotoPath);
        _version.BumpItems();
        return NoContent();
    }

    // ---------- helpers ----------

    private bool ValidateItem(ItemFormRequest r)
    {
        if (!Catalog.Categories.Contains(r.Category))
            ModelState.AddModelError(nameof(r.Category), "Choose a category from the list.");

        if (r.EventDate is { } date)
        {
            if (date > Catalog.MaxEventDate)
                ModelState.AddModelError(nameof(r.EventDate), "The date can't be in the future.");
            else if (date < Catalog.MinEventDate)
                ModelState.AddModelError(nameof(r.EventDate), $"The date can't be more than {Catalog.MaxYearsBack} years ago.");
        }
        return ModelState.IsValid;
    }

    private async Task<(Item? Item, string? Error)> BuildItemAsync(ItemFormRequest r, int userId)
    {
        string? photoPath = null;
        if (r.Photo != null)
        {
            var (path, error) = await _photos.SaveAsync(r.Photo);
            if (path == null) return (null, error);
            photoPath = path;
        }

        return (new Item
        {
            UserId = userId,
            Type = r.Type!.Value,
            Title = r.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(r.Description) ? null : r.Description.Trim(),
            Category = r.Category,
            Location = r.Location.Trim(),
            EventDate = r.EventDate!.Value,
            PhotoPath = photoPath
        }, null);
    }
}

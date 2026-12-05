using LostAndFound.Api.Data;
using LostAndFound.Api.Models;

namespace LostAndFound.Api.Services;

// "See what the user is doing": every important action is written to AuditLogs.
public class AuditService
{
    private readonly ApiContext _db;
    private readonly IHttpContextAccessor _http;

    public AuditService(ApiContext db, IHttpContextAccessor http)
    {
        _db = db;
        _http = http;
    }

    // Adds the entry; it is saved with the caller's next SaveChangesAsync.
    public void Add(int? userId, string action, string? details = null)
    {
        if (details != null && details.Length > 500) details = details[..500];

        _db.AuditLogs.Add(new AuditLog
        {
            UserId = userId,
            Action = action,
            Details = details,
            IpAddress = _http.HttpContext?.Connection.RemoteIpAddress?.ToString()
        });
    }
}

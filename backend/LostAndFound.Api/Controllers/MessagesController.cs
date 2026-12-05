using LostAndFound.Api.Data;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Infrastructure;
using LostAndFound.Api.Models;
using LostAndFound.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace LostAndFound.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/messages")]
public class MessagesController : ControllerBase
{
    private readonly ApiContext _db;
    private readonly AuditService _audit;

    public MessagesController(ApiContext db, AuditService audit)
    {
        _db = db;
        _audit = audit;
    }

    // GET api/messages -> received and sent, newest first; marks received ones as read
    [HttpGet]
    public async Task<ActionResult<List<MessageDto>>> List()
    {
        int me = User.GetUserId()!.Value;

        var rows = await _db.Messages.AsNoTracking()
            .Where(m => m.SenderId == me || m.ReceiverId == me)
            .OrderByDescending(m => m.SentAt)
            .Take(200)
            .Select(m => new
            {
                m.Id, m.ItemId, ItemTitle = m.Item!.Title, ItemType = m.Item.Type,
                m.SenderId, SenderName = m.Sender!.FullName, SenderEmail = m.Sender.Email, SenderPhone = m.Sender.Phone,
                m.ReceiverId, ReceiverName = m.Receiver!.FullName, ReceiverEmail = m.Receiver.Email, ReceiverPhone = m.Receiver.Phone,
                m.Body, m.SentAt, m.ReadAt
            })
            .ToListAsync();

        var result = rows.Select(r =>
        {
            bool incoming = r.ReceiverId == me;
            return new MessageDto(
                r.Id, r.ItemId, r.ItemTitle, r.ItemType, incoming,
                incoming ? r.SenderId : r.ReceiverId,
                incoming ? r.SenderName : r.ReceiverName,
                incoming ? r.SenderEmail : r.ReceiverEmail,
                incoming ? r.SenderPhone : r.ReceiverPhone,
                r.Body, r.SentAt, r.ReadAt != null || !incoming);
        }).ToList();

        await _db.Messages
            .Where(m => m.ReceiverId == me && m.ReadAt == null)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.ReadAt, (DateTime?)DateTime.UtcNow));

        return result;
    }

    // GET api/messages/unread-count -> tiny request for the badge in the menu
    [HttpGet("unread-count")]
    public async Task<ActionResult<int>> UnreadCount()
    {
        int me = User.GetUserId()!.Value;
        return await _db.Messages.CountAsync(m => m.ReceiverId == me && m.ReadAt == null);
    }

    // POST api/items/5/messages -> contact the owner / finder of an item
    [HttpPost("/api/items/{itemId:int}/messages")]
    public async Task<IActionResult> Send(int itemId, SendMessageRequest request)
    {
        int me = User.GetUserId()!.Value;
        var item = await _db.Items.FirstOrDefaultAsync(i => i.Id == itemId);
        if (item == null) return NotFound();
        if (item.UserId == me) return BadRequest(new { message = "You can't message yourself." });
        if (item.Status == ItemStatus.Returned) return BadRequest(new { message = "This item has already been returned." });

        _db.Messages.Add(new Message { ItemId = itemId, SenderId = me, ReceiverId = item.UserId, Body = request.Body.Trim() });
        _audit.Add(me, "message-sent", $"item #{itemId}");
        await _db.SaveChangesAsync();
        return NoContent();
    }

    // POST api/messages/reply -> only inside a conversation you are already part of
    [HttpPost("reply")]
    public async Task<IActionResult> Reply(ReplyRequest request)
    {
        int me = User.GetUserId()!.Value;
        if (request.ToUserId == me) return BadRequest(new { message = "You can't message yourself." });

        bool inConversation = await _db.Messages.AnyAsync(m => m.ItemId == request.ItemId &&
            ((m.SenderId == me && m.ReceiverId == request.ToUserId) || (m.SenderId == request.ToUserId && m.ReceiverId == me)));
        if (!inConversation) return NotFound();

        _db.Messages.Add(new Message { ItemId = request.ItemId, SenderId = me, ReceiverId = request.ToUserId, Body = request.Body.Trim() });
        _audit.Add(me, "message-reply", $"item #{request.ItemId}");
        await _db.SaveChangesAsync();
        return NoContent();
    }
}

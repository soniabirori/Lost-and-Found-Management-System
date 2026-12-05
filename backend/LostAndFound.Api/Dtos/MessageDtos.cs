using System.ComponentModel.DataAnnotations;
using LostAndFound.Api.Models;

namespace LostAndFound.Api.Dtos;

public class SendMessageRequest
{
    [Required, StringLength(1000, MinimumLength = 1)]
    public string Body { get; set; } = "";
}

public class ReplyRequest
{
    [Range(1, int.MaxValue)]
    public int ItemId { get; set; }

    [Range(1, int.MaxValue)]
    public int ToUserId { get; set; }

    [Required, StringLength(1000, MinimumLength = 1)]
    public string Body { get; set; } = "";
}

public record MessageDto(
    int Id,
    int ItemId,
    string ItemTitle,
    ItemType ItemType,
    bool IsIncoming,
    int OtherUserId,
    string OtherName,
    string OtherEmail,
    string? OtherPhone,
    string Body,
    DateTime SentAt,
    bool IsRead);

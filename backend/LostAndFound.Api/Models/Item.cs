namespace LostAndFound.Api.Models;

public enum ItemType
{
    Lost,
    Found
}

public enum ItemStatus
{
    Open,
    Returned
}

public class Item
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public User? User { get; set; }

    public ItemType Type { get; set; }
    public string Title { get; set; } = "";
    public string? Description { get; set; }
    public string Category { get; set; } = "";
    public string Location { get; set; } = "";
    public DateOnly EventDate { get; set; }
    public string? PhotoPath { get; set; }
    public ItemStatus Status { get; set; } = ItemStatus.Open;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? UpdatedAt { get; set; }

    public List<Message> Messages { get; set; } = new();
}

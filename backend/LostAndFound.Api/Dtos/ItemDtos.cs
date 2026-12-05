using System.ComponentModel.DataAnnotations;
using LostAndFound.Api.Models;

namespace LostAndFound.Api.Dtos;

public class ItemFormRequest
{
    [Required]
    public ItemType? Type { get; set; }

    [Required, StringLength(100, MinimumLength = 3)]
    public string Title { get; set; } = "";

    [StringLength(500)]
    public string? Description { get; set; }

    [Required, StringLength(50)]
    public string Category { get; set; } = "";

    [Required, StringLength(150, MinimumLength = 2)]
    public string Location { get; set; } = "";

    [Required]
    public DateOnly? EventDate { get; set; }

    public IFormFile? Photo { get; set; }

    // Edit only: remove the current photo
    public bool RemovePhoto { get; set; }
}

// "Don't ask for an account first": a guest fills in the report,
// and the account details are collected in the SAME request.
public class GuestReportRequest : ItemFormRequest
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = "";

    [Required, EmailAddress, StringLength(150)]
    public string Email { get; set; } = "";

    [Phone, StringLength(20)]
    public string? Phone { get; set; }

    [Required, StringLength(128)]
    public string Password { get; set; } = "";
}

public class ItemQuery
{
    public string? Search { get; set; }
    public ItemType? Type { get; set; }
    public string? Category { get; set; }
    public string? Status { get; set; } = "Open"; // Open | Returned | All

    [Range(1, 10_000)]
    public int Page { get; set; } = 1;

    [Range(1, 48)]
    public int PageSize { get; set; } = 12;
}

public class StatusRequest
{
    [Required]
    public ItemStatus? Status { get; set; }
}

public record ItemDto(
    int Id,
    ItemType Type,
    string Title,
    string? Description,
    string Category,
    string Location,
    DateOnly EventDate,
    string? PhotoUrl,
    ItemStatus Status,
    DateTime CreatedAt,
    string ReporterName);

public record ItemDetailDto(ItemDto Item, bool IsOwner, bool CanContact);

public record PagedResult<T>(IReadOnlyList<T> Items, int Total, int Page, int PageSize);

public record StatsDto(int OpenLost, int OpenFound, int Returned, int Members);

public record HomeDto(StatsDto Stats, IReadOnlyList<ItemDto> Recent);

public record MetaDto(
    IReadOnlyList<string> Categories,
    DateOnly MinEventDate,
    DateOnly MaxEventDate,
    int PasswordMinLength);

public record GuestReportResponse(AuthResponse Auth, ItemDto Item);

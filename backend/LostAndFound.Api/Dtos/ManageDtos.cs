namespace LostAndFound.Api.Dtos;

public class SetActiveRequest
{
    public bool IsActive { get; set; }
}

public record ManagedUserDto(
    int Id,
    string FullName,
    string Email,
    bool IsActive,
    bool MfaEnabled,
    int ItemCount,
    DateTime CreatedAt);

public record AuditDto(
    int Id,
    int? UserId,
    string Action,
    string? Details,
    string? IpAddress,
    DateTime CreatedAt);

public record OverviewDto(int Users, int Items, int OpenItems, int Returned, int Messages, int FailedLoginsToday);

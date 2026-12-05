namespace LostAndFound.Api.Models;

// Access levels use neutral names on purpose: nothing in the database,
// the API or the UI says "admin".
public enum AccessLevel
{
    Standard = 0,
    Elevated = 1
}

public class User
{
    public int Id { get; set; }
    public string FullName { get; set; } = "";
    public string Email { get; set; } = "";
    public string? Phone { get; set; }
    public string PasswordHash { get; set; } = "";
    public AccessLevel AccessLevel { get; set; } = AccessLevel.Standard;
    public bool IsActive { get; set; } = true;

    // Multi-factor authentication (authenticator app codes)
    public string? MfaSecret { get; set; }
    public bool MfaEnabled { get; set; }

    // Brute-force protection
    public int FailedLoginCount { get; set; }
    public DateTime? LockoutEndUtc { get; set; }

    // Accessibility preferences, saved per user
    public string Theme { get; set; } = "light";
    public int TextScale { get; set; } = 100;

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<Item> Items { get; set; } = new();
}

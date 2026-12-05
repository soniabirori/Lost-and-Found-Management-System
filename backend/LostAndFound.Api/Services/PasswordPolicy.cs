namespace LostAndFound.Api.Services;

// Strong password rules (weak passwords are rejected by the API, not only the UI).
public static class PasswordPolicy
{
    public const int MinLength = 10;

    private static readonly HashSet<string> CommonPasswords = new(StringComparer.OrdinalIgnoreCase)
    {
        "password", "password1", "password12", "password123", "passw0rd", "p@ssw0rd", "p@ssword1",
        "123456", "1234567", "12345678", "123456789", "1234567890", "qwerty", "qwerty123", "qwertyuiop",
        "abc123", "abcd1234", "letmein", "welcome", "welcome1", "welcome123", "admin", "admin123",
        "administrator", "iloveyou", "monkey", "dragon", "football", "sunshine", "princess", "changeme",
        "trustno1", "superman", "baseball", "master", "shadow", "michael", "qazwsx", "zaq12wsx"
    };

    public static List<string> Validate(string? password, string? email, string? fullName)
    {
        var errors = new List<string>();
        password ??= "";

        if (password.Length < MinLength) errors.Add($"Use at least {MinLength} characters.");
        if (password.Length > 128) errors.Add("Use at most 128 characters.");
        if (!password.Any(char.IsUpper)) errors.Add("Add an uppercase letter.");
        if (!password.Any(char.IsLower)) errors.Add("Add a lowercase letter.");
        if (!password.Any(char.IsDigit)) errors.Add("Add a number.");
        if (!password.Any(c => !char.IsLetterOrDigit(c))) errors.Add("Add a symbol, for example ! ? # or @.");

        string core = new string(password.Where(char.IsLetter).ToArray());
        if (CommonPasswords.Contains(password) || CommonPasswords.Contains(core))
            errors.Add("This password is too common.");

        string lower = password.ToLowerInvariant();
        string emailName = (email ?? "").Split('@')[0].ToLowerInvariant();
        if (emailName.Length >= 3 && lower.Contains(emailName))
            errors.Add("Don't include your email in the password.");

        foreach (var part in (fullName ?? "").ToLowerInvariant().Split(' ', StringSplitOptions.RemoveEmptyEntries))
        {
            if (part.Length >= 3 && lower.Contains(part))
            {
                errors.Add("Don't include your name in the password.");
                break;
            }
        }

        return errors;
    }
}

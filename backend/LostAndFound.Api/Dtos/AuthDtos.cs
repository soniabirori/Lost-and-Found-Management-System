using System.ComponentModel.DataAnnotations;

namespace LostAndFound.Api.Dtos;

public class RegisterRequest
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

public class LoginRequest
{
    [Required, EmailAddress]
    public string Email { get; set; } = "";

    [Required]
    public string Password { get; set; } = "";

    // Only needed when the account has MFA switched on
    public string? MfaCode { get; set; }
}

public class MfaCodeRequest
{
    [Required, RegularExpression(@"^\d{6}$", ErrorMessage = "Enter the 6-digit code.")]
    public string Code { get; set; } = "";
}

public class PreferencesRequest
{
    [Required, RegularExpression("^(light|dark|contrast)$")]
    public string Theme { get; set; } = "light";

    [Range(80, 160)]
    public int TextScale { get; set; } = 100;
}

public class UpdateProfileRequest
{
    [Required, StringLength(100, MinimumLength = 2)]
    public string FullName { get; set; } = "";

    [Phone, StringLength(20)]
    public string? Phone { get; set; }
}

public record MeDto(
    int Id,
    string FullName,
    string Email,
    string? Phone,
    bool MfaEnabled,
    string Theme,
    int TextScale,
    bool CanModerate);

public record AuthResponse(
    bool MfaRequired,
    string? AccessToken,
    int ExpiresIn,
    MeDto? User);

public record MfaSetupResponse(string Secret, string OtpAuthUri);

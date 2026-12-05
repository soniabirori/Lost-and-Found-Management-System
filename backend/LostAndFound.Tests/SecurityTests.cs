using LostAndFound.Api.Services;
using Xunit;

namespace LostAndFound.Tests;

public class PasswordPolicyTests
{
    [Theory]
    [InlineData("Sh0rt!")]              // too short
    [InlineData("alllowercase123!")]    // no uppercase
    [InlineData("ALLUPPERCASE123!")]    // no lowercase
    [InlineData("NoNumbersHere!!")]     // no number
    [InlineData("NoSymbols12345")]      // no symbol
    public void Weak_passwords_are_rejected(string password)
    {
        Assert.NotEmpty(PasswordPolicy.Validate(password, "someone@test.com", "Test Person"));
    }

    [Fact]
    public void Common_password_is_rejected_even_with_symbols()
    {
        Assert.NotEmpty(PasswordPolicy.Validate("Password123!", "someone@test.com", "Test Person"));
    }

    [Fact]
    public void Password_containing_the_users_name_is_rejected()
    {
        Assert.NotEmpty(PasswordPolicy.Validate("Grace-Moon-2026!", "grace@test.com", "Grace Uwase"));
    }

    [Fact]
    public void Strong_password_is_accepted()
    {
        Assert.Empty(PasswordPolicy.Validate("Blue-River-47!", "someone@test.com", "Test Person"));
    }
}

public class PasswordHasherTests
{
    [Fact]
    public void Correct_password_verifies()
    {
        string stored = PasswordHasher.Hash("Blue-River-47!");
        Assert.True(PasswordHasher.Verify("Blue-River-47!", stored));
    }

    [Fact]
    public void Wrong_password_fails()
    {
        string stored = PasswordHasher.Hash("Blue-River-47!");
        Assert.False(PasswordHasher.Verify("blue-river-47!", stored));
    }

    [Fact]
    public void Same_password_gives_different_hashes_because_of_the_salt()
    {
        Assert.NotEqual(PasswordHasher.Hash("Blue-River-47!"), PasswordHasher.Hash("Blue-River-47!"));
    }

    [Fact]
    public void Password_is_never_stored_in_plain_text()
    {
        Assert.DoesNotContain("Blue-River-47!", PasswordHasher.Hash("Blue-River-47!"));
    }
}

public class TotpTests
{
    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("12345")]
    [InlineData("1234567")]
    [InlineData("abcdef")]
    public void Badly_formed_codes_are_rejected(string? code)
    {
        Assert.False(Totp.Verify(Totp.GenerateSecret(), code));
    }

    [Fact]
    public void Secret_is_32_base32_characters()
    {
        string secret = Totp.GenerateSecret();
        Assert.Equal(32, secret.Length);
        Assert.Matches("^[A-Z2-7]+$", secret);
    }
}

public class CatalogTests
{
    [Fact]
    public void Dates_are_limited_to_the_last_two_years_and_never_the_future()
    {
        Assert.Equal(Catalog.Today, Catalog.MaxEventDate);
        Assert.Equal(Catalog.Today.AddYears(-2), Catalog.MinEventDate);
    }

    [Fact]
    public void There_are_ten_categories_including_other()
    {
        Assert.Equal(10, Catalog.Categories.Length);
        Assert.Contains("Other", Catalog.Categories);
    }
}
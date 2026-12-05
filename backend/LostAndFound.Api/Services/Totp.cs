using System.Security.Cryptography;
using System.Text;

namespace LostAndFound.Api.Services;

// Time-based one-time passwords (RFC 6238), the 6-digit codes shown by
// Google Authenticator / Microsoft Authenticator. Used for MFA.
public static class Totp
{
    private const string Alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    public static string GenerateSecret() => Base32Encode(RandomNumberGenerator.GetBytes(20));

    public static string BuildUri(string secret, string email) =>
        $"otpauth://totp/{Uri.EscapeDataString("LostAndFound:" + email)}?secret={secret}&issuer=LostAndFound&digits=6&period=30";

    public static bool Verify(string base32Secret, string? code, int window = 1)
    {
        if (string.IsNullOrWhiteSpace(code)) return false;
        code = code.Trim();
        if (code.Length != 6 || !code.All(char.IsDigit)) return false;

        byte[] key = Base32Decode(base32Secret);
        long step = DateTimeOffset.UtcNow.ToUnixTimeSeconds() / 30;

        for (int i = -window; i <= window; i++)
        {
            byte[] expected = Encoding.ASCII.GetBytes(Compute(key, step + i));
            if (CryptographicOperations.FixedTimeEquals(expected, Encoding.ASCII.GetBytes(code)))
                return true;
        }
        return false;
    }

    private static string Compute(byte[] key, long counter)
    {
        byte[] counterBytes = BitConverter.GetBytes(counter);
        if (BitConverter.IsLittleEndian) Array.Reverse(counterBytes);

        using var hmac = new HMACSHA1(key);
        byte[] hash = hmac.ComputeHash(counterBytes);

        int offset = hash[^1] & 0x0F;
        int binary = ((hash[offset] & 0x7F) << 24)
                   | (hash[offset + 1] << 16)
                   | (hash[offset + 2] << 8)
                   | hash[offset + 3];
        return (binary % 1_000_000).ToString("D6");
    }

    private static string Base32Encode(byte[] data)
    {
        var sb = new StringBuilder();
        int buffer = 0, bits = 0;
        foreach (byte b in data)
        {
            buffer = (buffer << 8) | b;
            bits += 8;
            while (bits >= 5)
            {
                sb.Append(Alphabet[(buffer >> (bits - 5)) & 31]);
                bits -= 5;
            }
            buffer &= (1 << bits) - 1;
        }
        if (bits > 0) sb.Append(Alphabet[(buffer << (5 - bits)) & 31]);
        return sb.ToString();
    }

    private static byte[] Base32Decode(string input)
    {
        string s = input.Trim().TrimEnd('=').Replace(" ", "").ToUpperInvariant();
        var output = new List<byte>();
        int buffer = 0, bits = 0;
        foreach (char c in s)
        {
            int value = Alphabet.IndexOf(c);
            if (value < 0) throw new FormatException("Invalid secret.");
            buffer = (buffer << 5) | value;
            bits += 5;
            if (bits >= 8)
            {
                output.Add((byte)((buffer >> (bits - 8)) & 0xFF));
                bits -= 8;
                buffer &= (1 << bits) - 1;
            }
        }
        return output.ToArray();
    }
}

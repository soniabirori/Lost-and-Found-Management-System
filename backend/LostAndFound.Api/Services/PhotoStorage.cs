namespace LostAndFound.Api.Services;

// Saves uploaded photos safely: size limit, allowed types, and a check of the
// file's real content (magic bytes), so a renamed .exe is rejected.
public class PhotoStorage
{
    private const long MaxBytes = 5 * 1024 * 1024;
    private static readonly string[] AllowedExtensions = { ".jpg", ".jpeg", ".png", ".gif", ".webp" };
    private readonly string _uploadsFolder;

    public PhotoStorage(IWebHostEnvironment env)
    {
        string webRoot = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        _uploadsFolder = Path.Combine(webRoot, "uploads");
    }

    public async Task<(string? Path, string? Error)> SaveAsync(IFormFile file)
    {
        if (file.Length == 0) return (null, "The photo is empty.");
        if (file.Length > MaxBytes) return (null, "Photo must be smaller than 5 MB.");

        string ext = System.IO.Path.GetExtension(file.FileName).ToLowerInvariant();
        if (!AllowedExtensions.Contains(ext)) return (null, "Photo must be a JPG, PNG, GIF or WEBP image.");

        byte[] header = new byte[12];
        await using (var peek = file.OpenReadStream())
        {
            int read = await peek.ReadAsync(header);
            if (read < 12 || !LooksLikeImage(header)) return (null, "The file is not a valid image.");
        }

        Directory.CreateDirectory(_uploadsFolder);
        string fileName = Guid.NewGuid().ToString("N") + (ext == ".jpeg" ? ".jpg" : ext);

        await using (var stream = new FileStream(System.IO.Path.Combine(_uploadsFolder, fileName), FileMode.CreateNew))
        {
            await file.CopyToAsync(stream);
        }
        return ("/uploads/" + fileName, null);
    }

    public void Delete(string? photoPath)
    {
        if (string.IsNullOrEmpty(photoPath) || !photoPath.StartsWith("/uploads/")) return;
        string fullPath = System.IO.Path.Combine(_uploadsFolder, System.IO.Path.GetFileName(photoPath));
        if (File.Exists(fullPath)) File.Delete(fullPath);
    }

    private static bool LooksLikeImage(byte[] h)
    {
        bool jpeg = h[0] == 0xFF && h[1] == 0xD8 && h[2] == 0xFF;
        bool png = h[0] == 0x89 && h[1] == 0x50 && h[2] == 0x4E && h[3] == 0x47;
        bool gif = h[0] == 0x47 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x38;
        bool webp = h[0] == 0x52 && h[1] == 0x49 && h[2] == 0x46 && h[3] == 0x46
                 && h[8] == 0x57 && h[9] == 0x45 && h[10] == 0x42 && h[11] == 0x50;
        return jpeg || png || gif || webp;
    }
}

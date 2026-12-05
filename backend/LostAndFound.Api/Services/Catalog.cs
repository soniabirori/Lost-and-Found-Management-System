namespace LostAndFound.Api.Services;

// Fixed data the frontend downloads ONCE (GET /api/meta) and keeps,
// so choosing a category never needs a backend call.
public static class Catalog
{
    public static readonly string[] Categories =
    {
        "Phone", "Wallet", "Keys", "Bag", "ID / Documents",
        "Electronics", "Clothing", "Jewelry", "Books", "Other"
    };

    // Items can only be reported for the last 2 years, never in the future.
    public const int MaxYearsBack = 2;

    public static DateOnly Today => DateOnly.FromDateTime(DateTime.UtcNow);
    public static DateOnly MinEventDate => Today.AddYears(-MaxYearsBack);
    public static DateOnly MaxEventDate => Today;
}

// Bumped every time items change, so cached lists are thrown away.
public class CacheVersion
{
    private int _items;
    public int Items => Volatile.Read(ref _items);
    public void BumpItems() => Interlocked.Increment(ref _items);
}

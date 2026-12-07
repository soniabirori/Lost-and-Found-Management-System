using Microsoft.Extensions.Caching.Memory;

namespace LostAndFound.Api.Services;

// One switch for the server-side cache, so performance can be measured
// with the optimization OFF (baseline) and ON, under the same conditions.
// appsettings.json -> "Performance": { "UseCache": true | false }  (read live, no restart needed)
public class AppCache
{
    private readonly IMemoryCache _cache;
    private readonly IConfiguration _config;

    public AppCache(IMemoryCache cache, IConfiguration config)
    {
        _cache = cache;
        _config = config;
    }

    public bool Enabled => _config.GetValue("Performance:UseCache", true);

    public async Task<T> GetOrCreateAsync<T>(string key, TimeSpan lifetime, Func<Task<T>> load)
    {
        if (!Enabled) return await load();

        var value = await _cache.GetOrCreateAsync(key, entry =>
        {
            entry.AbsoluteExpirationRelativeToNow = lifetime;
            return load();
        });
        return value!;
    }
}

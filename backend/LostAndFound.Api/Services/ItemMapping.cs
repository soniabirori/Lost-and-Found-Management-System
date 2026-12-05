using System.Linq.Expressions;
using LostAndFound.Api.Dtos;
using LostAndFound.Api.Models;

namespace LostAndFound.Api.Services;

public static class ItemMapping
{
    // Used inside EF queries, so only the needed columns are read from SQL Server.
    public static readonly Expression<Func<Item, ItemDto>> ToDto = i => new ItemDto(
        i.Id, i.Type, i.Title, i.Description, i.Category, i.Location, i.EventDate,
        i.PhotoPath, i.Status, i.CreatedAt, i.User!.FullName);

    public static ItemDto Map(Item i, string reporterName) => new(
        i.Id, i.Type, i.Title, i.Description, i.Category, i.Location, i.EventDate,
        i.PhotoPath, i.Status, i.CreatedAt, reporterName);
}

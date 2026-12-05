using LostAndFound.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace LostAndFound.Api.Data;

public class ApiContext : DbContext
{
    public ApiContext(DbContextOptions<ApiContext> options) : base(options)
    {
    }

    public DbSet<User> Users => Set<User>();
    public DbSet<Item> Items => Set<Item>();
    public DbSet<Message> Messages => Set<Message>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<User>(e =>
        {
            e.HasIndex(u => u.Email).IsUnique();
            e.Property(u => u.FullName).HasMaxLength(100).IsRequired();
            e.Property(u => u.Email).HasMaxLength(150).IsRequired();
            e.Property(u => u.Phone).HasMaxLength(20);
            e.Property(u => u.PasswordHash).HasMaxLength(255).IsRequired();
            e.Property(u => u.MfaSecret).HasMaxLength(64);
            e.Property(u => u.Theme).HasMaxLength(20);
        });

        modelBuilder.Entity<Item>(e =>
        {
            e.Property(i => i.Type).HasConversion<string>().HasMaxLength(10);
            e.Property(i => i.Status).HasConversion<string>().HasMaxLength(20);
            e.Property(i => i.Title).HasMaxLength(100).IsRequired();
            e.Property(i => i.Description).HasMaxLength(500);
            e.Property(i => i.Category).HasMaxLength(50).IsRequired();
            e.Property(i => i.Location).HasMaxLength(150).IsRequired();
            e.Property(i => i.PhotoPath).HasMaxLength(255);

            e.HasOne(i => i.User)
             .WithMany(u => u.Items)
             .HasForeignKey(i => i.UserId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasIndex(i => new { i.Status, i.CreatedAt });
            e.HasIndex(i => i.UserId);

            e.ToTable(t =>
            {
                t.HasCheckConstraint("CK_Items_Type", "[Type] IN ('Lost','Found')");
                t.HasCheckConstraint("CK_Items_Status", "[Status] IN ('Open','Returned')");
            });
        });

        modelBuilder.Entity<Message>(e =>
        {
            e.Property(m => m.Body).HasMaxLength(1000).IsRequired();

            // Deleting an item deletes its messages automatically
            e.HasOne(m => m.Item)
             .WithMany(i => i.Messages)
             .HasForeignKey(m => m.ItemId)
             .OnDelete(DeleteBehavior.Cascade);

            e.HasOne(m => m.Sender)
             .WithMany()
             .HasForeignKey(m => m.SenderId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasOne(m => m.Receiver)
             .WithMany()
             .HasForeignKey(m => m.ReceiverId)
             .OnDelete(DeleteBehavior.Restrict);

            e.HasIndex(m => m.ReceiverId);
            e.HasIndex(m => m.SenderId);
        });

        modelBuilder.Entity<RefreshToken>(e =>
        {
            e.Property(r => r.TokenHash).HasMaxLength(100).IsRequired();
            e.HasIndex(r => r.TokenHash).IsUnique();
            e.HasOne(r => r.User)
             .WithMany()
             .HasForeignKey(r => r.UserId)
             .OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<AuditLog>(e =>
        {
            e.Property(a => a.Action).HasMaxLength(50).IsRequired();
            e.Property(a => a.Details).HasMaxLength(500);
            e.Property(a => a.IpAddress).HasMaxLength(45);
            e.HasIndex(a => a.CreatedAt);
        });
    }
}

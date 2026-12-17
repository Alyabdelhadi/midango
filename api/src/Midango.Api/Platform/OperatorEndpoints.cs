using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Midango.Api.Data;
using Midango.Api.Identity;
using static Midango.Api.Identity.AdminEndpoints;

namespace Midango.Api.Platform;

/// The operator's hands on a venue: open it (act as its manager), suspend it, and see what was changed.
public static class OperatorEndpoints
{
    public sealed record ActResponse(string AccessToken, DateTimeOffset ExpiresAt, Guid VenueId, string NameEn, string NameAr);
    public sealed record VenueCourtDto(string NameEn, string NameAr, string SportEn, string SportAr, bool Indoor, decimal HourlyPrice, bool Active);
    public sealed record VenueStaffDto(Guid Id, string DisplayName, string Email, StaffRole Role, bool Active);
    public sealed record VenueDetailDto(
        Guid Id, string NameEn, string NameAr, string? AddressEn, string? AddressAr, bool Published, bool Suspended,
        string CurrencyCode, string TimeZoneId, decimal VatPercent, DateTimeOffset CreatedAt,
        List<VenueCourtDto> Courts, List<VenueStaffDto> Staff);
    public sealed record OperatorActionDto(DateTimeOffset At, string OperatorName, string Method, string Path, int Status);

    /// The audit log: every change an operator makes, inside a venue (acting token) or anywhere in /admin,
    /// recorded after the endpoint has answered.
    public static IApplicationBuilder UseOperatorActionLog(this IApplicationBuilder app) =>
        app.Use(async (http, next) =>
        {
            await next();
            if (HttpMethods.IsGet(http.Request.Method) || HttpMethods.IsHead(http.Request.Method) || HttpMethods.IsOptions(http.Request.Method)) return;
            var path = http.Request.Path.Value ?? "";
            Guid op;
            Guid? venue;
            if (http.User.ActingOperatorId() is { } acting && http.User.StaffVenueId() is { } actingVenue)
                (op, venue) = (acting, actingVenue);
            else if (http.User.FindFirstValue(AppClaims.Role) == nameof(StaffRole.PlatformOperator)
                     && path.StartsWith("/admin", StringComparison.OrdinalIgnoreCase))
                (op, venue) = (http.User.SubjectId(), VenueInPath(path));
            else return;
            var db = http.RequestServices.GetRequiredService<MidangoDb>();
            db.ChangeTracker.Clear(); // don't re-save anything the endpoint left tracked
            db.OperatorActions.Add(new OperatorAction
            {
                OperatorId = op, VenueId = venue, Method = http.Request.Method,
                Path = path[..Math.Min(300, path.Length)],
                Status = http.Response.StatusCode,
                At = http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow(),
            });
            await db.SaveChangesAsync(CancellationToken.None);
        });

    /// "/admin/venues/{id}/…" and "/admin/accounting/…/{id}…" changes belong to that venue.
    private static Guid? VenueInPath(string path)
    {
        var parts = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
        for (var i = 1; i < parts.Length; i++)
            if (parts[i - 1] is "venues" or "statements" && Guid.TryParse(parts[i], out var id)) return id;
        return null;
    }

    public static void MapOperatorEndpoints(this IEndpointRouteBuilder app)
    {
        // Acting tokens carry role VenueManager, so they can never reach these.
        var venues = app.MapGroup("/admin/venues").RequireAuthorization(Policies.PlatformOperator);

        venues.MapPost("/{id:guid}/act", async (Guid id, ClaimsPrincipal user, MidangoDb db, TokenService tokens, CancellationToken ct) =>
        {
            var venue = await db.Venues.SingleOrDefaultAsync(v => v.Id == id, ct);
            if (venue is null) return ApiErrors.Fail(404, "Venue not found.");
            if (venue.Suspended) return ApiErrors.Fail(409, "This venue is suspended. Unsuspend it before opening it.");

            var operatorId = user.SubjectId();
            var op = await db.Staff.SingleAsync(s => s.Id == operatorId, ct);
            var (token, expiresAt) = tokens.CreateAccess(AppClaims.ActingFor(op, id), TokenService.ActingLifetime);
            return Results.Ok(new ActResponse(token, expiresAt, venue.Id, venue.NameEn, venue.NameAr));
        });

        venues.MapPost("/{id:guid}/suspend", async (Guid id, MidangoDb db, TimeProvider clock, CancellationToken ct) =>
        {
            var venue = await db.Venues.SingleOrDefaultAsync(v => v.Id == id, ct);
            if (venue is null) return ApiErrors.Fail(404, "Venue not found.");
            venue.Suspended = true;
            venue.Published = false;
            await db.SaveChangesAsync(ct);

            var now = clock.GetUtcNow();
            await db.RefreshTokens
                .Where(t => t.SubjectKind == SubjectKind.Staff && t.RevokedAt == null
                    && db.Staff.Any(s => s.Id == t.SubjectId && s.VenueId == id))
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAt, now), ct);
            return Results.Ok(new VenueSummary(venue.Id, venue.NameEn, venue.NameAr, venue.Published, venue.Suspended));
        });

        venues.MapPost("/{id:guid}/unsuspend", async (Guid id, MidangoDb db, CancellationToken ct) =>
        {
            var venue = await db.Venues.SingleOrDefaultAsync(v => v.Id == id, ct);
            if (venue is null) return ApiErrors.Fail(404, "Venue not found.");
            venue.Suspended = false; // stays unpublished until someone publishes it
            await db.SaveChangesAsync(ct);
            return Results.Ok(new VenueSummary(venue.Id, venue.NameEn, venue.NameAr, venue.Published, venue.Suspended));
        });

        // One venue at a glance for the operator's venue page; photos come from /media, money from accounting.
        venues.MapGet("/{id:guid}", async (Guid id, MidangoDb db, CancellationToken ct) =>
        {
            var v = await db.Venues.AsNoTracking().SingleOrDefaultAsync(x => x.Id == id, ct);
            if (v is null) return ApiErrors.Fail(404, "Venue not found.");
            var courts = await db.Courts.AsNoTracking().Where(c => c.VenueId == id)
                .Join(db.SportCategories, c => c.CategoryId, k => k.Id, (c, k) => new { c, k })
                .OrderBy(x => x.c.SortOrder).ThenBy(x => x.c.NameEn)
                .Select(x => new VenueCourtDto(x.c.NameEn, x.c.NameAr, x.k.NameEn, x.k.NameAr, x.c.Indoor, x.c.HourlyPrice, x.c.Active))
                .ToListAsync(ct);
            var staff = await db.Staff.AsNoTracking().Where(s => s.VenueId == id)
                .OrderBy(s => s.Role).ThenBy(s => s.DisplayName)
                .Select(s => new VenueStaffDto(s.Id, s.DisplayName, s.Email, s.Role, s.Active))
                .ToListAsync(ct);
            return Results.Ok(new VenueDetailDto(v.Id, v.NameEn, v.NameAr, v.AddressEn, v.AddressAr, v.Published, v.Suspended,
                v.CurrencyCode, v.TimeZoneId, v.VatPercent, v.CreatedAt, courts, staff));
        });

        venues.MapGet("/{id:guid}/actions", async (Guid id, MidangoDb db, CancellationToken ct) =>
            Results.Ok(await db.OperatorActions.AsNoTracking()
                .Where(a => a.VenueId == id)
                .Join(db.Staff, a => a.OperatorId, s => s.Id, (a, s) => new { a, s.DisplayName })
                .OrderByDescending(x => x.a.At).ThenByDescending(x => x.a.Id)
                .Take(50)
                .Select(x => new OperatorActionDto(x.a.At, x.DisplayName, x.a.Method, x.a.Path, x.a.Status))
                .ToListAsync(ct)));
    }
}

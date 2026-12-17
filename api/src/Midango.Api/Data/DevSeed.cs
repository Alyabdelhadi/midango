using Midango.Api.Bookings;
using Midango.Api.Catalog;
using Midango.Api.Identity;
using Midango.Api.Loyalty;
using Midango.Api.Tournaments;
using Midango.Api.Venues;
using Microsoft.EntityFrameworkCore;

namespace Midango.Api.Data;

/// Development only: `dotnet run -- --reseed-lebanon` wipes every venue (with its courts, bookings,
/// tournaments, staff and statements) and every sport, then adds popular sports and Lebanese demo venues.
/// Customers, Midango team accounts, venue requests and content are kept.
internal static class DevSeed
{
    public static async Task ReseedLebanonAsync(IServiceProvider services)
    {
        await using var scope = services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<MidangoDb>();
        await using var tx = await db.Database.BeginTransactionAsync();

        // Children first: most links to venues, courts and sports are Restrict.
        await db.PointsEntries.Where(p => p.BookingId != null).ExecuteDeleteAsync();
        await db.Bookings.ExecuteDeleteAsync();
        await db.TournamentMatches.ExecuteDeleteAsync();
        await db.TournamentTeams.ExecuteDeleteAsync();
        await db.Tournaments.ExecuteDeleteAsync();
        await db.Customers.Where(c => c.BlockedByStaffId != null)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.BlockedByStaffId, (Guid?)null));
        await db.Staff.Where(s => s.VenueId != null).ExecuteDeleteAsync();
        await db.Courts.ExecuteDeleteAsync();
        await db.Venues.ExecuteDeleteAsync();
        await db.SportCategories.ExecuteDeleteAsync();

        var sports = Sports.Select((s, i) => new SportCategory
        {
            NameEn = s.En, NameAr = s.Ar, IconKey = s.Icon, DurationsMinutes = s.Durations,
            PlayersPerMatch = s.Players, SortOrder = i,
            Features = [new() { NameEn = "Floodlights", NameAr = "إنارة ليلية", SortOrder = 0 }],
        }).ToDictionary(c => c.NameEn);
        db.SportCategories.AddRange(sports.Values);

        foreach (var v in Venues)
        {
            var venue = new Venue
            {
                NameEn = v.En, NameAr = v.Ar, AddressEn = v.AddrEn, AddressAr = v.AddrAr,
                Latitude = v.Lat, Longitude = v.Lng, TimeZoneId = "Asia/Beirut", CurrencyCode = "USD",
                VatPercent = 11m, FreeCancellationHours = 12, Published = true,
            };
            db.Venues.Add(venue);
            foreach (var day in Enum.GetValues<DayOfWeek>())
                db.OpeningHours.Add(new OpeningHours { VenueId = venue.Id, Day = day, Opens = new(8, 0), Closes = new(23, 0) });

            var n = 0;
            foreach (var (sport, count) in v.Courts)
            {
                var cat = sports[sport];
                for (var i = 1; i <= count; i++, n++)
                    db.Courts.Add(new Court
                    {
                        VenueId = venue.Id, CategoryId = cat.Id, Indoor = sport is not "Football" and not "Tennis",
                        NameEn = $"{sport} {i}", NameAr = $"{cat.NameAr} {i}",
                        HourlyPrice = Sports.First(s => s.En == sport).Price, SortOrder = n,
                        Features = [cat.Features[0]],
                    });
            }
        }

        await db.SaveChangesAsync();
        await tx.CommitAsync();
    }

    private sealed record Sport(string En, string Ar, string Icon, int[] Durations, int Players, decimal Price);
    private sealed record DemoVenue(string En, string Ar, string AddrEn, string AddrAr, double Lat, double Lng, (string Sport, int Count)[] Courts);

    // Hourly prices in USD, typical for Lebanon.
    private static readonly Sport[] Sports =
    [
        new("Padel", "بادل", "circle-dot", [60, 90, 120], 4, 40),
        new("Football", "كرة القدم", "goal", [60, 90], 10, 60),
        new("Basketball", "كرة السلة", "trophy", [60, 90], 10, 50),
        new("Tennis", "تنس", "target", [60, 90, 120], 2, 25),
        new("Volleyball", "كرة الطائرة", "volleyball", [60, 90], 12, 40),
        new("Squash", "سكواش", "activity", [45, 60], 2, 15),
        new("Badminton", "ريشة طائرة", "award", [60], 4, 15),
        new("Table tennis", "كرة الطاولة", "medal", [30, 60], 2, 8),
    ];

    // Made-up demo venues in real Lebanese areas.
    private static readonly DemoVenue[] Venues =
    [
        new("Achrafieh Padel Club", "نادي الأشرفية للبادل", "Sassine Square, Achrafieh, Beirut", "ساحة ساسين، الأشرفية، بيروت", 33.8869, 35.5208, [("Padel", 4)]),
        new("Hamra Sports Hub", "مركز الحمرا الرياضي", "Hamra Street, Beirut", "شارع الحمرا، بيروت", 33.8966, 35.4823, [("Basketball", 2), ("Table tennis", 3)]),
        new("Verdun Squash & Fitness", "فردان سكواش وفتنس", "Rashid Karami Street, Verdun, Beirut", "شارع رشيد كرامي، فردان، بيروت", 33.8833, 35.4870, [("Squash", 3), ("Badminton", 2)]),
        new("Mar Mikhael Five-a-Side", "مار مخايل خماسيات", "Armenia Street, Mar Mikhael, Beirut", "شارع أرمينيا، مار مخايل، بيروت", 33.8975, 35.5262, [("Football", 2)]),
        new("Dbayeh Waterfront Courts", "ملاعب ضبية البحرية", "Dbayeh Highway, Metn", "أوتوستراد ضبية، المتن", 33.9387, 35.5868, [("Padel", 3), ("Tennis", 2)]),
        new("Jounieh Bay Sports", "جونية باي سبورتس", "Maameltein Road, Jounieh", "طريق المعاملتين، جونية", 33.9808, 35.6178, [("Football", 2), ("Volleyball", 1)]),
        new("Byblos Tennis Club", "نادي جبيل للتنس", "Old Port Road, Jbeil", "طريق المرفأ القديم، جبيل", 34.1230, 35.6519, [("Tennis", 4)]),
        new("Broummana Hills Arena", "ملاعب تلال برمانا", "Main Road, Broummana", "الطريق العام، برمانا", 33.8826, 35.6250, [("Padel", 2), ("Basketball", 1)]),
        new("Baabda Sports Park", "حديقة بعبدا الرياضية", "Hazmieh Roundabout, Baabda", "مستديرة الحازمية، بعبدا", 33.8530, 35.5380, [("Football", 3), ("Basketball", 1)]),
        new("Zahle Valley Courts", "ملاعب وادي زحلة", "Boulevard, Zahle", "البولفار، زحلة", 33.8463, 35.9019, [("Football", 2), ("Tennis", 2)]),
        new("Tripoli Olympic Hall", "قاعة طرابلس الأولمبية", "Al Mina Road, Tripoli", "طريق الميناء، طرابلس", 34.4367, 35.8497, [("Basketball", 2), ("Volleyball", 2)]),
        new("Saida Seaside Padel", "صيدا سي سايد بادل", "Corniche, Saida", "الكورنيش البحري، صيدا", 33.5606, 35.3756, [("Padel", 2), ("Squash", 1)]),
    ];
}

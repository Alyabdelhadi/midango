using Midango.Api.Catalog;
using Midango.Api.Venues;

namespace Midango.Api.Bookings;

/// Converts between UTC instants and the venue's wall clock.
public static class VenueClock
{
    public static TimeZoneInfo Zone(Venue venue) => TimeZoneInfo.FindSystemTimeZoneById(venue.TimeZoneId);

    /// A venue wall-clock time as an instant, also on clock-change days (Beirut changes at midnight):
    /// a repeated hour means its first pass; a skipped hour is read with the offset from before the jump,
    /// so 00:30 on the spring-forward night is the moment the clock showed 01:30.
    public static DateTimeOffset ToInstant(DateTime local, TimeZoneInfo zone)
    {
        var t = DateTime.SpecifyKind(local, DateTimeKind.Unspecified);
        var offset = zone.IsAmbiguousTime(t) ? zone.GetAmbiguousTimeOffsets(t).Max()
            : zone.IsInvalidTime(t) ? zone.GetUtcOffset(t.AddDays(-1))
            : zone.GetUtcOffset(t);
        return new DateTimeOffset(t, offset);
    }

    public static DateTime ToLocal(DateTimeOffset instant, TimeZoneInfo zone) => TimeZoneInfo.ConvertTime(instant, zone).DateTime;
}

/// Start times a venue sells, from its weekly opening hours. All values are venue-local wall-clock times.
public static class Slots
{
    public const int StepMinutes = 30;
    public const int MaxDaysAhead = 30;

    /// The opening period of one business day; it ends on the next calendar day when it closes after midnight.
    public static (DateTime Opens, DateTime Closes)? Period(DateOnly day, IReadOnlyList<OpeningHours> hours)
    {
        var row = hours.FirstOrDefault(h => h.Day == day.DayOfWeek);
        if (row is null) return null;
        var opens = day.ToDateTime(row.Opens);
        var closes = day.ToDateTime(row.Closes);
        if (row.Closes <= row.Opens) closes = closes.AddDays(1);
        return (opens, closes);
    }

    /// Every StepMinutes from opening while the whole booking fits before closing.
    public static IEnumerable<DateTime> Starts(DateOnly day, IReadOnlyList<OpeningHours> hours, int minutes)
    {
        if (Period(day, hours) is not { } period) yield break;
        for (var start = period.Opens; start.AddMinutes(minutes) <= period.Closes; start = start.AddMinutes(StepMinutes))
            yield return start;
    }

    /// True when the booking is one of the sold start times of its own business day or of the previous one
    /// (a 00:30 start belongs to the evening before when that day closes after midnight).
    public static bool Bookable(DateTime localStart, int minutes, IReadOnlyList<OpeningHours> hours)
    {
        if (localStart.Second != 0 || localStart.Millisecond != 0) return false;
        var day = DateOnly.FromDateTime(localStart);
        return Fits(day) || Fits(day.AddDays(-1));

        bool Fits(DateOnly businessDay) =>
            Period(businessDay, hours) is { } p
            && localStart >= p.Opens
            && localStart.AddMinutes(minutes) <= p.Closes
            && (localStart - p.Opens).TotalMinutes % StepMinutes == 0;
    }

    /// The local window a "day" covers on the schedule, list and Today: the opening period,
    /// or the calendar day when the venue is closed.
    public static (DateTime From, DateTime To) DayWindow(DateOnly day, IReadOnlyList<OpeningHours> hours) =>
        Period(day, hours) ?? (day.ToDateTime(TimeOnly.MinValue), day.ToDateTime(TimeOnly.MinValue).AddDays(1));

    /// The business day a local moment belongs to: 01:00 is still "yesterday" while yesterday's period runs.
    public static DateOnly BusinessDay(DateTime local, IReadOnlyList<OpeningHours> hours)
    {
        var day = DateOnly.FromDateTime(local);
        return Period(day.AddDays(-1), hours) is { } p && local < p.Closes ? day.AddDays(-1) : day;
    }
}

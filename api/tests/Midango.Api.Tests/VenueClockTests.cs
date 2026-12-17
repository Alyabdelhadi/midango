using Midango.Api.Bookings;

namespace Midango.Api.Tests;

/// Beirut changes clocks at midnight: 28 Mar 2027 00:00 → 01:00, and 31 Oct 2027 00:00 → 30 Oct 23:00.
public class VenueClockTests
{
    private static readonly TimeZoneInfo Beirut = TimeZoneInfo.FindSystemTimeZoneById("Asia/Beirut");

    private static DateTimeOffset At(int y, int mo, int d, int h, int mi) =>
        VenueClock.ToInstant(new DateTime(y, mo, d, h, mi, 0), Beirut);

    [Fact]
    public void Winter_and_summer_use_their_own_offsets()
    {
        Assert.Equal(TimeSpan.FromHours(2), At(2027, 1, 10, 20, 0).Offset);
        Assert.Equal(TimeSpan.FromHours(3), At(2027, 7, 10, 20, 0).Offset);
    }

    [Fact]
    public void Skipped_hour_is_read_with_the_offset_from_before_the_jump()
    {
        Assert.True(Beirut.IsInvalidTime(new DateTime(2027, 3, 28, 0, 30, 0)));
        var instant = At(2027, 3, 28, 0, 30);
        Assert.Equal(new DateTimeOffset(2027, 3, 27, 22, 30, 0, TimeSpan.Zero), instant.ToUniversalTime());
        Assert.Equal(new DateTime(2027, 3, 28, 1, 30, 0), VenueClock.ToLocal(instant, Beirut));
    }

    [Fact]
    public void Repeated_hour_means_its_first_pass()
    {
        Assert.True(Beirut.IsAmbiguousTime(new DateTime(2027, 10, 30, 23, 30, 0)));
        Assert.Equal(new DateTimeOffset(2027, 10, 30, 20, 30, 0, TimeSpan.Zero), At(2027, 10, 30, 23, 30).ToUniversalTime());
    }

    [Fact]
    public void Round_trip_is_exact_on_normal_days()
    {
        var local = new DateTime(2027, 5, 4, 18, 30, 0);
        Assert.Equal(local, VenueClock.ToLocal(VenueClock.ToInstant(local, Beirut), Beirut));
    }
}

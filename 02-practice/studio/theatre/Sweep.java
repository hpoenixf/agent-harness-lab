import java.time.LocalTime;
import java.util.stream.IntStream;

public class Sweep {
    static int minutes(String value) {
        var time = LocalTime.parse(value);
        return time.getHour() * 60 + time.getMinute();
    }
    public static void main(String[] args) {
        int blockedFrom = minutes("12:00");
        int blockedUntil = minutes("14:00");
        for (String start : args) {
            int first = minutes(start) - 15;
            int last = minutes("16:00") + 10;
            if (minutes(start) >= minutes("16:00"))
                throw new IllegalArgumentException(start);
            long count = IntStream.range(first, last)
                .filter(minute -> minute >= blockedFrom
                    && minute < blockedUntil)
                .count();
            System.out.println(start + "\t" + count);
        }
    }
}

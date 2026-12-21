const bcrypt = require('bcrypt');
const pool = require('./db');

async function seed() {
    try {
        const adminHash = await bcrypt.hash('Admin123!', 10);
        const userHash = await bcrypt.hash('test1234', 10);

        await pool.query(
            `INSERT INTO users (name, email, password_hash, role, home_area)
             VALUES ('Admin', 'admin@routewise.com', $1, 'admin', 'Accra')
             ON CONFLICT (email) DO NOTHING`,
            [adminHash]
        );

        await pool.query(
            `INSERT INTO users (name, email, password_hash, role, home_area, work_or_campus_area)
             VALUES ('Naila', 'naila@test.com', $1, 'user', 'Madina', 'Legon')
             ON CONFLICT (email) DO NOTHING`,
            [userHash]
        );

        const routeCount = await pool.query('SELECT COUNT(*)::int AS n FROM routes');
        if (routeCount.rows[0].n === 0) {
            await pool.query(
                `INSERT INTO routes (origin, destination, mode, fare, travel_time_mins, peak_note, status) VALUES
                ('Circle', 'Legon', 'Tro-tro', 8, 55, 'Heavy traffic 6-9am and 4-7pm near Tetteh Quarshie', 'approved'),
                ('Kaneshie', 'Osu', 'Tro-tro', 6, 45, 'Slow around Ring Road Central in the evening', 'approved'),
                ('Madina', 'Circle', 'Tro-tro', 7, 60, 'Long queues at Madina on weekday mornings', 'approved'),
                ('Accra Central', 'Tema', 'Bus', 10, 75, 'Motorway is busy from 4pm', 'approved'),
                ('Legon', 'Madina', 'Shared Taxi', 5, 20, 'Fewer cars late in the evening', 'approved'),
                ('Kasoa', 'Circle', 'Tro-tro', 12, 90, 'Winneba road is worst from 5-8am', 'approved'),
                ('Osu', 'Labadi', 'Shared Taxi', 6, 25, 'Busy on weekends near the beach road', 'approved'),
                ('Achimota', 'Kaneshie', 'Bus', 5, 35, 'Delays near Achimota overhead at peak times', 'approved')`
            );
        }

        const guideCount = await pool.query('SELECT COUNT(*)::int AS n FROM safety_guides');
        if (guideCount.rows[0].n === 0) {
            await pool.query(
                `INSERT INTO safety_guides (title, category, content) VALUES
                ('Boarding safely', 'Boarding', 'Wait for the vehicle to stop fully before you board. Let passengers get off first, and never run alongside a moving vehicle or hang on the door.'),
                ('Keeping your belongings secure', 'Personal Safety', 'Keep your phone and wallet in a front pocket or a zipped bag. Avoid holding your phone near open windows, and keep your bag on your lap rather than on the floor.'),
                ('Fares and change tips', 'Fares', 'Ask the mate for the fare before you pay. Keep small notes ready, and count your change before the vehicle moves off.'),
                ('First-time rider guide', 'First-time Riders', 'Learn the main stop names on your route and ask the mate to alert you at your stop. Watch how other passengers board and pay before you try it yourself.'),
                ('Queue etiquette', 'Etiquette', 'Join the queue at the back and wait your turn. Offer seats to elderly people, pregnant women and people with disabilities.'),
                ('Travelling at night', 'Personal Safety', 'Tell a friend or family member your route and expected arrival time. Avoid empty vehicles, and sit near the door or close to the driver if you can.')`
            );
        }

        console.log('Database seeded successfully');
    } catch (error) {
        console.error('Seeding failed:', error.message);
    } finally {
        await pool.end();
    }
}

seed();
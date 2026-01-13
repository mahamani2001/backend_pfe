module.exports = {
    development: {
        client: 'pg',
        connection: process.env.DATABASE_URL || 'postgres://postgres:mahamani@localhost:5432/psychat',
        migrations: {
            directory: './migration'
        },
        seeds: {
            directory: './seeds'
        }
    },
    production: {
        client: 'pg',
        connection: process.env.DATABASE_URL,
        migrations: {
            directory: './migration'
        },
        seeds: {
            directory: './seeds'
        }
    }
};
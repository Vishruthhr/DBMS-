// ============================================================
// Database Setup Script — Creates database, tables, sample data
// Run: node database/setup.js
// ============================================================
const mysql  = require('mysql2/promise');
const fs     = require('fs');
const path   = require('path');
const bcrypt = require('bcryptjs');
require('dotenv').config();

async function setup() {
    console.log('🔧 Setting up database...\n');

    // Connect without database first to create it
    const connection = await mysql.createConnection({
        host:     process.env.DB_HOST || 'localhost',
        port:     process.env.DB_PORT || 3306,
        user:     process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true
    });

    try {
        // Read and execute schema
        const schemaPath = path.join(__dirname, 'schema.sql');
        let schema = fs.readFileSync(schemaPath, 'utf8');

        // Generate proper bcrypt hashes for sample data
        const adminHash   = await bcrypt.hash('admin123', 10);
        const studentHash = await bcrypt.hash('student123', 10);

        // Replace placeholder hashes with real ones
        schema = schema.replace(/\$2a\$10\$qG6P0PZ\/Vg7j6G8cWQBPKeQJ1vRC0R8OodNxSFm4Y8bfAWXvS8YKO/g, adminHash);
        schema = schema.replace(/\$2a\$10\$Xn7G5Y3Y6D9K8VjEw2B\.eOzl3QyV8VvZ5W7C5BxA9YqH2X6K4mFRa/g, studentHash);

        // Execute the schema (split by semicolons to handle multi-statement)
        const statements = schema
            .split(';')
            .map(s => s.trim())
            .filter(s => s.length > 0 && !s.startsWith('--'));

        for (const stmt of statements) {
            try {
                await connection.query(stmt);
            } catch (err) {
                // Ignore duplicate key errors (for re-running)
                if (err.code !== 'ER_DUP_ENTRY' && err.code !== 'ER_DUP_KEYNAME' && err.code !== 'ER_TABLE_EXISTS_ERROR') {
                    console.warn(`⚠ Warning: ${err.message}`);
                }
            }
        }

        console.log('✅ Database "exam_system" created successfully!');
        console.log('✅ All tables created!');
        console.log('✅ Sample data inserted!\n');
        console.log('📋 Login Credentials:');
        console.log('   Student: email = aarav@example.com, password = student123');
        console.log('   Admin:   username = admin, password = admin123\n');
        console.log('🚀 Start the server with: npm start\n');

    } catch (err) {
        console.error('❌ Setup failed:', err.message);
    } finally {
        await connection.end();
    }
}

setup();

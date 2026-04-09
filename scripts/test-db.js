const mysql = require('mysql2/promise');

const passwords = ['', 'root', 'password', 'admin', 'mysql', 'root123', 'password123'];

async function testPasswords() {
    for (const pw of passwords) {
        console.log(`Testing password: "${pw}"...`);
        try {
            const connection = await mysql.createConnection({
                host: 'localhost',
                user: 'root',
                password: pw
            });
            console.log(`✅ Success! Root password is: "${pw}"`);
            await connection.end();
            process.exit(0);
        } catch (err) {
            console.log(`❌ Failed: ${err.message}`);
        }
    }
    console.log('No common passwords worked.');
    process.exit(1);
}

testPasswords();

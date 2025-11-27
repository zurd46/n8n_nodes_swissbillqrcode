// Temporäres Script um die Env Vars zu überprüfen
import dotenv from 'dotenv';
dotenv.config();

console.log('=== Environment Variables Check ===');
console.log('ADMIN_API_KEY:', process.env.ADMIN_API_KEY);
console.log('NEXT_PUBLIC_ADMIN_KEY:', process.env.NEXT_PUBLIC_ADMIN_KEY);
console.log('MONGODB_URI:', process.env.MONGODB_URI ? 'SET' : 'NOT SET');
console.log('');
console.log('Keys match:', process.env.ADMIN_API_KEY === process.env.NEXT_PUBLIC_ADMIN_KEY);

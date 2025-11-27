import NextAuth from 'next-auth';
import CredentialsProvider from 'next-auth/providers/credentials';
import clientPromise from '@/lib/mongodb';
import bcrypt from 'bcryptjs';

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'Admin Login',
      credentials: {
        email: { label: 'E-Mail', type: 'email' },
        ***REMOVED***: { label: 'Passwort', type: '***REMOVED***' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.***REMOVED***) {
          return null;
        }

        const client = await clientPromise;
        const db = client.db('swissqrbill');

        const admin = await db.collection('admins').findOne({
          email: credentials.email
        });

        if (!admin) {
          return null;
        }

        const isValid = await bcrypt.compare(credentials.***REMOVED***, admin.***REMOVED***Hash);

        if (!isValid) {
          return null;
        }

        return {
          id: admin._id.toString(),
          email: admin.email,
          name: admin.name,
          role: admin.role
        };
      }
    })
  ],
  session: {
    strategy: 'jwt'
  },
  pages: {
    signIn: '/admin/login'
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).role = token.role;
      }
      return session;
    }
  }
});

export { handler as GET, handler as POST };

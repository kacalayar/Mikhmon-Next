import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { verifyPassword } from "./crypto";
import { getAdminCredentials } from "./router-config";

export const { handlers, signIn, signOut, auth } = NextAuth({
  providers: [
    Credentials({
      name: "Credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const inputUser =
          typeof credentials?.username === "string" ? credentials.username : "";
        const inputPass =
          typeof credentials?.password === "string" ? credentials.password : "";

        if (!inputUser || !inputPass) return null;

        const admin = await getAdminCredentials();
        if (inputUser !== admin.username) return null;

        const isHashed = admin.password.includes(":");
        const isValid = isHashed
          ? verifyPassword(inputPass, admin.password)
          : inputPass === admin.password;

        if (isValid) {
          return {
            id: "1",
            name: admin.username,
            email: `${admin.username}@mikhmon.local`,
          };
        }
        return null;
      },
    }),
  ],
  pages: {
    signIn: "/login",
  },
  callbacks: {
    authorized: async ({ auth }) => {
      return !!auth;
    },
  },
});

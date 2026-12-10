import { pool } from "../../config/db.js";
import bcrypt from 'bcrypt';
import jwt, { type SignOptions } from 'jsonwebtoken';

const createUser = async (payload: any) => {
    const { name, email, password, role } = payload;
    const normalizedName = name.trim();
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedRole = role.trim().toLowerCase();
        
        const existingUser = await pool.query(
            `SELECT id FROM users WHERE email = $1`,
            [normalizedEmail]
        );

        if (existingUser.rows.length > 0) {
            return {
                success: false,
                message: "User already exists with this email"
            };
        }
        
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);
        
        const result = await pool.query(
            `INSERT INTO users (name, email, password, role)
             VALUES ($1, $2, $3, $4)
             RETURNING id, name, email, role, created_at, updated_at`,
            [normalizedName, normalizedEmail, hashedPassword, normalizedRole]
        );
        
        return result.rows[0];
    }

    const getUserByEmail = async (email: string, password: string) => {
        const normalizedEmail = email.trim().toLowerCase();

        const result = await pool.query(
            `SELECT id, name, email, password, role
             FROM users
             WHERE email = $1`,
            [normalizedEmail]
        );
        
        if (result.rows.length === 0) {
            return {
                success: false,
                message: "Invalid email or password"
            };
        }

        const user = result.rows[0];        
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return {
                success: false,
                message: "Invalid email or password"
            };
        }

        const jwtSecret = process.env.JWT_SECRET;
        const jwtExpiresIn = process.env.JWT_EXPIRES_IN || "7d";

        if (!jwtSecret) {
            throw new Error("JWT_SECRET is not configured");
        }

        const signOptions = {
            expiresIn: jwtExpiresIn
        } as SignOptions;
        
        const token = jwt.sign(
            {
                id: user.id,
                role: user.role
            },
            jwtSecret,
            signOptions
        );
        
        return {
            success: true,
            message: "Login successful",
            data: {
                token,
                user: {
                    id: user.id,
                    name: user.name,
                    email: user.email,
                    role: user.role
                }
            }
        };

        return result.rows[0];
    };

    export const userService = {
        createUser,
        getUserByEmail
    };
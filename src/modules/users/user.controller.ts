import type { Request, Response } from "express";
import { userService } from './user.service.js';

const registerUser = async (req: Request, res: Response) => {
    try {
        const { name, email, password, role } = req.body;

        if (!name || !email || !password || !role) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        if (
            typeof name !== "string" ||
            typeof email !== "string" ||
            typeof password !== "string" ||
            typeof role !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid input data"
            });
        }
        
        const normalizedName = name.trim();
        const normalizedEmail = email.trim().toLowerCase();

        if (!normalizedName || !role.trim()) {
            return res.status(400).json({
                success: false,
                message: "Name and role cannot be empty"
            });
        }
        
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Invalid email format"
            });
        }
        
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 8 characters long"
            });
        }
        
        const allowedRoles = ["organizer", "attendee"];

        if (!allowedRoles.includes(role.trim().toLowerCase())) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role"
            });
        }

        const result = await userService.createUser(req.body);
        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            data: result
        });

    } catch (error) {
        console.error("Error registering user:", error);

        return res.status(500).json({
            success: false,
            message: "Error registering user"
        });
    }
};

const loginUser = async (req: Request, res: Response) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }
        
        if (
            typeof email !== "string" ||
            typeof password !== "string"
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid email or password format"
            });
        }
        
        const normalizedEmail = email.trim().toLowerCase();
        
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailRegex.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Invalid email format"
            });
        }
        
        const result = await userService.getUserByEmail(normalizedEmail, password);
        return res.status(result.success ? 200 : 401).json(result);

    } catch (error) {
        console.error("Error logging in:", error);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

export const userController = {
    registerUser,
    loginUser
};
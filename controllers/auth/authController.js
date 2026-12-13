import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { validationResult } from 'express-validator';
import dotenv from 'dotenv';
dotenv.config();
import { user } from '../../models/user.js';

const JWT_SECRET = process.env.JWT_SECRET;

const loginController = async (req, res) => {
    const result = validationResult(req);
    if (!result.isEmpty()) {
        
        console.error('Validation errors in request', result.array());
            return res.status(400).json({error: result.array()});

    } try {
        const email = req.body.email;
        
        const theUser = await user.findOne({email: email}).setOptions({skipTenant: true});

        if (!theUser) return res.status(404).json({message: "User not found"});

        const passwordResult = await bcrypt.compare(req.body.password, theUser.password);

        if (!passwordResult) {
            console.error('Passwords do not match');
            return res.status(400).json({ error: 'Incorrect details, please try again.' });
        }

        if (theUser.passwordResetRequired || req.body.voluntaryReset === true) {
            let payload = {
                user: {
                    id: theUser._id.toString(),
                    scope: 'password_reset_only'
                }
            };
            const tempAuthToken = jwt.sign(payload, JWT_SECRET, {expiresIn: '10m'});
            return res.status(200).json({message: "Password reset required", authToken: tempAuthToken});
        }

        let payload = {
            user: {
                id: theUser._id.toString(),
                role: theUser.role,
                companyId: theUser.companyId,
                department: theUser.departmentId,
                scope: 'user_scope'
            },
        };

        const authToken = jwt.sign(payload, JWT_SECRET, {expiresIn: '1h'});
        
        return res.status(200).json({
            authToken: authToken, 
            firstName: theUser.firstName, 
            lastName: theUser.lastName, 
            email: email, 
            message: "User logged in!"
        });

    } catch (e) {
        console.error(e);
        return res.status(500).json({message: 'Internal server error', details: e.message});
    };
};

const passwordReset = async (req, res) => {

    const result = validationResult(req);
    if (!result.isEmpty()) {
        console.error('Validation errors in request', result.array());
        return res.status(400).json({error: result.array()});
    }

    try {
        const theUser = await user.findOne({email: req.body.email}).setOptions({skipTenant: true});

        if (!theUser) return res.status(404).json({message: "User not found"});

        const oldPassword = await bcrypt.compare(req.body.oldPassword, theUser.password);

        if (!oldPassword) return res.status(400).json({messaged: "Old password incorrect"});

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(req.body.newPassword, salt);

        theUser.password = hash;
        theUser.passwordResetRequired = false;

        await theUser.save();

        let payload = {
            user: {
                id: theUser._id.toString(),
                role: theUser.role,
                companyId: theUser.companyId.toString(),
                department: theUser.departmentId,
                scope: 'user_scope'
            }
        };

        const authToken = jwt.sign(payload, JWT_SECRET, {expiresIn: '1h'});
        return res.status(200).json({authToken: authToken, message: "User logged in!"});

    } catch (e) {
        console.log(e)
        return res.status(500).json({message: 'Internal server error', details: e.message});
    }
};

const demoLogin = async (req, res) => {
    try {

        let envVars;

        if(req.body.environment === "adminEnvironment") {
            envVars = {
                email: process.env.DEMO_ADMIN_EMAIL,
                companyId: process.env.DEMO_ADMIN_COMPANY_ID
            } 
        } else {
            envVars = {
                email: process.env.DEMO_STD_USER_EMAIL,
                companyId: process.env.DEMO_STD_USER_COMPANY_ID
            }
        };



        const theUser = await user.findOne({email: envVars.email}).setOptions({skipTenant: true});
            if (!theUser) return res.status(404).json({message: "User not found"});

        let payload = {
            user: {
                id: theUser._id.toString(),
                role: theUser.role,
                companyId: envVars.companyId,
                department: theUser.departmentId,
                scope: 'user_scope'
            },
        };

        const authToken = jwt.sign(payload, JWT_SECRET, {expiresIn: '1h'});
        
        return res.status(200).json({
            authToken: authToken,  
            message: "User logged in!"
        });

    } catch (e) {
        console.error(e);
        return res.status(500).json({message: 'Internal server error', details: e.message});
    }
}

export {
    loginController,
    passwordReset,
    demoLogin
}
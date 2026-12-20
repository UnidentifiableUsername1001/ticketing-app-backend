import { validationResult } from 'express-validator';
import { user } from '../../models/user.js';
import { department } from '../../models/department.js';
import bcrypt from 'bcryptjs';

const userGetAll = async (req, res) => {
        try {
        const userArray = await user.find({}).select('-password')
        .populate({path: 'departmentId', select: '_id name'})
        .exec();
        return res.status(200).json({userArray: userArray});
    } catch (e) {
        console.log('Error: ' + e);
        res.status(500).send('Internal server error');
    }
};

const getUserById = async (req, res) => {
    try {
        const targetUser = await user.findById(req.params.id).select('-password').exec();

        if(!targetUser) return res.status(404).json({message: `User with ID: ${req.params.id}  not found`});

        return res.status(200).json({message: "User found!", user: targetUser});
    } catch (e) {
        console.log(e);
        res.status(500).send('Internal server error');
    }
}

const createUser = async (req, res) => {
    try {
        const result = validationResult(req);
        if (!result.isEmpty()) {
            console.log('Validation errors in request', result.array());
            return res.status(400).json({error: result.array()});
        }

        const {jobTitle, firstName, lastName, email, password, departmentId, role} = req.body;
        const checkIfExisting = await user.findOne({email: email});
        const checkDept = await department.findOne({_id: departmentId});

        if (checkIfExisting) {
            return res.status(409).json({message: "Duplicate entry."});
        };

        if (!checkDept) {
            return res.status(404).json({message: "Department not found"});
        };

        const salt = await bcrypt.genSalt(10);
        const hash = await bcrypt.hash(password, salt);

        const newUser = new user({
            jobTitle: jobTitle,
            firstName: firstName,
            lastName: lastName,
            email: email,
            password: hash,
            departmentId: departmentId, 
            role: role,
            companyId: req.user.companyId,
        });

        await newUser.save();
        return res.status(201).json({message: "New user successfully created."});
    } catch (e) {
        console.log(e);
        return res.status(500).send("Internal server error");
    }
};

const updateUser = async (req, res) => {
    try {
        const userId = req.params.userId

        const userToUpdate = await user.findOne({_id: userId});
        
        if (!userToUpdate) {
            return res.status(404).json({ message: `User "${userId}" not found`});
        }

        if(userToUpdate.email === process.env.DEMO_ADMIN_EMAIL || userToUpdate.email === process.env.DEMO_STD_USER_EMAIL) {
            return res.status(403).json({message: "Editing demo user credentials is disabled."});
        }

        if (req.user.role !== 'Admin' && req.user.role !== 'Manager') {
            return res.status(403).json({message: "Not authorised to update users outside your department"});
        }

        const setFields = {};

        for (const [key, value] of Object.entries(req.body)) {
            if(value !== undefined && value !== '') {
                let trimOrInit = typeof value == 'string' 
                    ? value.trim()
                    : value
                setFields[key] = trimOrInit;
            }
        }

        if (Object.keys(setFields).length === 0) {
            return res.status(400).json({ message: "No valid fields provided for update" });
        }

        userToUpdate.$set(setFields);
        await userToUpdate.save()

        return res.status(200).json({ 
            message: "User updated successfully", 
            user: userToUpdate 
        });

    } catch (e) {
        console.error("Update error:", e);
        return res.status(500).json({ message: "Internal server error" });
    }
};

const deleteUser = async (req, res) => {
    try {
        const userId = req.params.userId

        const userEmail = await user.findOne({_id: userId}).select('email');

        if(!userEmail) return res.status(404).json({message: "User not found"})

        if(userEmail.email === process.env.DEMO_ADMIN_EMAIL || userEmail.email === process.env.DEMO_STD_USER_EMAIL)
            return res.status(403).json({message: "Demo account cannot be deleted"});
        
        const deleted = await user.deleteOne({ _id: userId});

        if(deleted.deletedCount < 1) return res.status(404).json({message: "User not found"});

        return res.status(200).json({message: "User deleted!"});
    } catch (e) {
        console.log(e);
        return res.status(500).json({message: 'Internal Server Error'});
    }
};

export {
    userGetAll,
    createUser,
    updateUser,
    getUserById,
    deleteUser
}
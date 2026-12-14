import { user } from "../../models/user";
import { company } from "../../models/company";
import { department } from "../../models/department";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { faker } from "@faker-js/faker";
import { fakeCompany, fakeDepartment, fakePerson } from "./fakeDocuments";

async function seedOneOfEach(options={
    assertPasswordReset: false,
    setRole: null
}) {
    let documents = {
        user: fakePerson(options.setRole),
        department: fakeDepartment(),
        company: fakeCompany(),
    };
    
    documents.user.passwordResetRequired = options.assertPasswordReset;

    const newCompany = new company(documents.company);
        await newCompany.save();

    const newDepartment = new department({...documents.department, companyId: newCompany._id});
        newDepartment.$locals.skipTenant = true
        await newDepartment.save();

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(documents.user.password, salt);
    const newUser = new user({
        ...documents.user,
        password: hash,
        companyId: newCompany._id,
        departmentId: newDepartment._id
    });
        newUser.$locals.skipTenant = true
        await newUser.save();
    
    documents = {
        ...documents,
        company: {
            ...documents.company,
            companyId: newCompany._id,
            _id: newCompany._id
        },
        department: {
            ...documents.department,
            companyId: newDepartment._id,
            _id: newDepartment._id
        },
        user: {
            ...documents.user,
            companyId: newCompany._id,
            _id: newUser._id,
            departmentId: newDepartment._id
        }
    }

    return documents;
};

export {
    seedOneOfEach
}
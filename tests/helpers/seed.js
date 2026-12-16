import { user } from "../../models/user";
import { company } from "../../models/company";
import { department } from "../../models/department";
import { ticket } from "../../models/ticket";
import bcrypt from "bcryptjs";
import { fakeCompany, fakeDepartment, fakePerson, fakeTicket } from "./fakeDocuments";

// <---------- Design Notes ---------->
// [ ARCHITECTURE ]
// I want the function seedData to seed a number of documents based on the numToSeed option. I can create an iterable array from the integer provided by each prop of numToSeed
// A document will be seeded for each element of said integer array. It's important, however, that seed follows the stages:

// Tenant --> Department --> User --> Ticket --> Comment

// To achieve this, the tenant acts as the primary loop with nested loops for each other document below that.
// As to the distribution of documents between tenants, I think duplication of document structure accross each tenant is fine, but I should be careful not to
// have all proceeding stages be products of the preceding document total, for example: 

// 2 tenants * 2 departments * 2 users * 2 tickets * 2 comments = 2^5 

// Although I doubt there's need for more than 2 tenants in a given test, I'll cap the total of each document to 4
// To prevent 4^5 max operations, I'll employ the following rules:

// Allow d departments per Te tenants (d*Te) -> The given number of users is distributed randomly accross the departments, the tickets accross the users 
// and the comments across the tickets. This results in a worst case operational overhead of: 
// Te(d + u + t + c) = 4(16) = 64 or 2^6
// 
// The function ultimately returns an array of tenant objects ->  { company: {}, departments: [{}], users: [{}], tickets: [{}], comments: [{}] }
//
//
// [ ROLES ]
// Regarding roles, I want to ensure that if options.amount.users > 1, at least 1 user is an Admin, 1 user is the role of options.setRole 
// and the rest are randomly assigned. If options.amount.users === 1, then setRole is assigned to the users role

async function seedData(options={
    assertPasswordReset: false,
    setRole: null,
    amount: {
        tenants: 1,
        departments: 1,
        users: 1,
        tickets: 0,
        comments: 0
    }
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
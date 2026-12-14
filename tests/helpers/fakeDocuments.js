import { faker } from "@faker-js/faker";

function fakeCompany() {
    return {
        companyName: faker.company.name(),
        numberOfEmployees: Math.floor(Math.random() * 1000),
        companyAddress: faker.location.streetAddress({useFullAddress: true})
    }
};

function fakePerson() {
    const roles = ['User', 'Admin', 'Manager'];
    return {
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
        jobTitle: faker.person.jobTitle(),
        email: faker.internet.email(),
        password: faker.internet.password({
            length: 20,
            prefix: '1!Gh'
        }),
        role: roles[Math.floor(Math.random() * 3)],
        companyId: null,
        departmentId: null,
        passwordResetRequired: false
    }
};

function fakeDepartment() {
    return {
        companyId: null,
        name: faker.commerce.department(),
        config: {
            assignmentStrategy: 'Load Balance' 
        } 
    }
};

export {
    fakeCompany,
    fakeDepartment,
    fakePerson
}
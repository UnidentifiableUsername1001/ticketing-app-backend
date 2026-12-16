import { faker } from "@faker-js/faker";

function fakeCompany() {
    return {
        companyName: faker.company.name(),
        numberOfEmployees: Math.floor(Math.random() * 1000),
        companyAddress: faker.location.streetAddress({useFullAddress: true})
    }
};

function fakeDepartment(options={
    ticketTypes: [{
        typeName: '',
        fields: [{name: '', expectedType: '', toolTipText: '', dataSource: '', required: true || false}]
    }]
}) {
    const theDepartment = {
        companyId: null,
        name: faker.commerce.department(),
        config: {
            assignmentStrategy: 'Load Balance' 
        } 
    }

    if(options && Object.keys(options).length > 0) {
        for(const op in options) {
            theDepartment[op] = options[op]
        }
    }

    return theDepartment
};

function fakePerson(options={
    role: '',
    companyId: '',
    departmentId: '',
    passwordResetRequired: false,
}) {
    const roles = ['User', 'Admin', 'Manager'];
    const randomRole = roles[Math.floor(Math.random() * 3)]
    const thePerson = {
        firstName: faker.person.firstName(),
        lastName: faker.person.lastName(),
        jobTitle: faker.person.jobTitle(),
        email: faker.internet.email(),
        password: faker.internet.password({
            length: 20,
            prefix: '1!Gh'
        }),
        role: randomRole,
        companyId: null,
        departmentId: null,
        passwordResetRequired: false
    }

    if(options && Object.keys(options).length > 0) {
        for(const op in options) {
            if(op === 'role' && options[op] !== '' && roles.includes(options[op])) {
                thePerson[op] = options[op]
            } else {
                thePerson[op] = options[op]
            }
            
        }
    }
    return thePerson
};

function fakeTicket (
    {user={}, department={}, company={}}, 
    options={
        customAttributes: [{key, value}],
        followers: [{}],
        assignedTo: '',
        description: {
            mentions: [{}],
            attachments: [{fileName: '', fileUrl: '', fileType: '', uploadedAt}]
        },
        companyId: '',
        departmentId: ''
    } 
) {
    const theTicket = {
        title: faker.lorem.words(5),
        description: {
            bodyText: faker.lorem.words(15)
        },
        ticketType: 'General Enquiry',
        status: 'Open',
        createdBy: user._id,
        companyId: company._id,
        departmentId: department._id,
    }

    if(options && Object.keys(options).length > 0) {
        for(const op in options) {
            op === 'description'
            ? theTicket[op] = {...theTicket[op], ...options[op]}
            : theTicket[op] = options[op]
        }
    }

    return theTicket
};

function fakeComment(
    {user={}, department={}, company={}, ticket={}},
    options={
        mentions: [''],
        attachments: [{fileName: '', fileUrl: '', fileType: '', uploadedAt}]
    }
) {
    const theComment = {
        bodyText: faker.lorem.words(15),
        companyId: company._id,
        ticketId: ticket._id,
        postedBy: user._id
    }

    if(options && Object.keys(options).length > 0) {
        for(const op in options) {
            theComment[op] = options[op]
        }
    }

    return theComment;
}

export {
    fakeCompany,
    fakeDepartment,
    fakePerson,
    fakeTicket,
    fakeComment
}
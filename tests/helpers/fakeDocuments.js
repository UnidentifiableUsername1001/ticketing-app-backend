import { faker } from "@faker-js/faker";

/**
 * 
* @returns {Object} Returns a company object
 */
function fakeCompany() {
    return {
        companyName: faker.company.name(),
        numberOfEmployees: Math.floor(Math.random() * 1000),
        companyAddress: faker.location.streetAddress({useFullAddress: true})
    }
};

/**
 * @typedef {Object} FieldData
 * @property {string} name - Name of the ticket type
 * @property {string} [expectedType] - Expected type not restricted to primitives (includes 'dropdown')
 * @property {string} [toolTipText] - A hint for the user
 * @property {string} [dataSource] - Where the dropdown data comes from
 * @property  {boolean} required - whether it's required
 */

/**
 * @typedef {Object} TicketType
 * @property {string} typeName Name of the ticketType
 * @property {FieldData[]} [fields]
 */

/**
 * @typedef {Object} TicketTypes
 * @property {TicketType[]} [ticketTypes] 
 */

/**
 * 
 * @param {TicketTypes} [options={}]
 * @returns {Object} Returns department object
 */

function fakeDepartment(options) {
    const theDepartment = {
        companyId: null,
        name: faker.string.alphanumeric({length: 20}),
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

/**
 * @typedef {Object} UserOptions
 * @property {string} [role=null] Optional role assertion, defaults to random
 * @property {boolean} [passwordResetRequired=false] Option password reset flag
 */

/**
 * @typedef {Object} IDs
 * @property {Object | string} company The company object or it's associated string _id
 * @property {Object | string} department The department object or it's associated string _id 
 */

/**
 * @param {IDs} entityIDs
 * @param {UserOptions} [options={}] 
 * @returns Returns a user object 
 */

function fakePerson({company, department}, options) {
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
        role: options?.role ?? randomRole,
        companyId: company?._id ?? company,
        departmentId: department?._id ?? department,
        passwordResetRequired: options?.passwordResetRequired ?? false
    }

    if(options && Object.keys(options).length > 0) {
        for(const op in options) {
            if(op !== 'role') {
                thePerson[op] = options[op]
            } else {
                null
            }
        }
    }
    return thePerson
};

/**
 * @typedef {Object} CustomAttribute
 * @property {string} key The name of the custom field of an associated ticket type
 * @property {any} value The input value of a custome field of an associated ticket type
 */

/**
 * @typedef {string} Follower 
 */

/**
 * @typedef {string} Mention
 */

/**
 * @typedef {Object} Attachments
 * @property {string} fileName The name of an S3 uploaded file
 * @property {string} fileUrl The presigned S3 URL
 * @property {string} fileType The mime type of the file
 * @property {string} uploadedAt The date it was uploaded
 */

/**
 * @typedef {Object} Description
 * @property {string} bodyText An optional string of bodyText
 * @property {Mention[]} [mentions] An array of user ID strings of which are parsed from the description bodyText.
 * @property {Attachments[]} [attachments] An array of file attachment meta data objects 
 */

/**
 * @typedef {Object} IDs
 * @property {Object | string} user
 * @property {Object | string} company 
 * @property {Object | string} department
 * 
 */

/**
 * @typedef {Object} TicketOptions
 * @property {CustomAttribute[]} [customAttributes] Custom attributes assigned to the ticket if custom fields were created at ticketType instantiation
 * @property {Follower[]} [followers] A list of user IDs, of which are following this ticket
 * @property {Description} [description] Provides ability to inject description data.
 */

/**
 * 
 * @param {IDs} entityIDs Accepts the saved document object or string _id of company, department or user objects
 * @param {TicketOptions} [options] An optional object to inject custom data into the saved ticket
 * @returns 
 */

function fakeTicket ({user, department, company}, options) {
    const theTicket = {
        title: faker.lorem.words(5),
        description: {
            bodyText: options?.description?.bodyText ?? faker.lorem.words(15)
        },
        ticketType: 'General Enquiry',
        status: 'Open',
        createdBy: user._id ?? user,
        companyId: company._id ?? company,
        departmentId: department._id ?? department,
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

/**
 * @typedef {string} Mention
 */

/**
 * @typedef {Object} Attachments
 * @property {string} fileName The name of an S3 uploaded file
 * @property {string} fileUrl The presigned S3 URL
 * @property {string} fileType The mime type of the file
 * @property {string} uploadedAt The date it was uploaded
 */

/**
 * @typedef {Object} CommentOptions
 * @property {string} bodyText An optional string of bodyText
 * @property {Mention[]} [mentions] An array of user ID strings of which are parsed from the description bodyText.
 * @property {Attachments[]} [attachments] An array of file attachment meta data objects 
 */

/**
 * @typedef {Object} IDs
 * @property {Object | string} company 
 * @property {Object | string} department
 * @property {Object | string} user
 * @property {Object | string} ticket
 */

/**
 * 
 * @param {IDs} entityIDs Accepts the saved document object or string _id of company, department, user and ticket objects
 * @param {CommentOptions} [options] Provides ability to inject comment data.
 * @returns 
 */

function fakeComment({user, department, company, ticket}, options) {
    const theComment = {
        bodyText: options?.bodyText ?? faker.lorem.words(15),
        companyId: company._id ?? company,
        ticketId: ticket._id ?? ticket,
        postedBy: user._id ?? user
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
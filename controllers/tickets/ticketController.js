import mongoose from 'mongoose';
import { ticket } from '../../models/ticket.js';
import { user } from '../../models/user.js';
import { ticketAssignment } from '../../services/ticket-services/ticketServices.js';
import { comments } from '../../models/comments.js';
import { ticketNotify } from '../../services/email-notifications/notificationController.js';

const ticketCreate = async (req, res) => {
    try {

        const custAttributes = req.body.customAttributes 
            ? req.body.customAttributes.map(({key, value}) => ({key: key, value: value})) 
            : [];
        const assignedUser = await ticketAssignment(req.body.departmentId);
        const mappedFollowers = req.body.description.mentions.map((mention) => ({_id: mention}));
        const newTicket = new ticket({
            title: req.body.title,
            description: {
                ...req.body.description,
                postedBy: req.user.id
            },
            ticketType: req.body.ticketType,
            createdBy: req.user.id,
            departmentId: req.body.departmentId,
            assignedTo: assignedUser,
            customAttributes: custAttributes,
            followers: [...mappedFollowers]
        });

        await newTicket.save();

        ticketNotify({
            ticket: newTicket,
            initiator: {
                mongoId: req.user.id
            },
            updateType: "ticketCreated",
        });

        return res.status(201).json({message: `Ticket #${newTicket.ticketNumber} created!`, id: newTicket._id})
    } catch (e) {
        console.error('Error processing: ', e);
        return res.status(500).json({error: e, message: "Internal server error"});
    };
};


const ticketGetAll = async (req, res) => {
    try {

        let query = {};

        if (!req.query.search) {
            query.status = { $ne: 'Closed'}
        }

        if (req.user.role !== 'Admin' && !req.query.search) {
            query.departmentId = req.user.department;
        };

        const ticketArray = await ticket.find(query)
            .populate({path: 'createdBy', select: '-jobTitle -password'})
            .populate({path: 'assignedTo', select: '-jobTitle -password'})
            .populate({path: 'departmentId', select: 'name _id'})
            .populate({path: 'followers', select: '-jobTitle -password'})
            .exec();

            return res.status(200).json({message: "Tickets loaded", ticketArray: ticketArray});  

    } catch (e) {
        console.error('Error processing: ', e);
        return res.status(500).send("Internal server error");
    };
};

const getRequestedByUser = async (req, res) => {
    try {
        const query = req.user.id;
        
        const ticketArray = await ticket.find({createdBy: query})
            .populate({path: 'createdBy', select: '-jobTitle -password'})
            .populate({path: 'assignedTo', select: '-jobTitle -password'})
            .populate({path: 'departmentId', select: 'name _id'})
            .exec();

        return res.status(200).json({message: "Tickets loaded", ticketArray: ticketArray});
    } catch (e) {
        console.error('Error processing: ', e);
        return res.status(500).send("Internal server error");
    };
};

const ticketSearch = async (req, res) => {
    try {

        console.log(req.query);
        let query = {};
        const { page = 1, limit = 10} = req.query;
        const reqObjKey = Object.keys(req.query);
        const reqObjValue = Object.keys(req.query).map(key => req.query[key]);

        
        const setQuery = () => {
            const whiteList = ['_id', 'ticketNumber', 'status', 'departmentId', 'ticketType', 'assignedTo', 'createdBy'];
            for (let i = 0; i < reqObjValue.length; i++) {
                if (reqObjValue[i] !== undefined && reqObjValue[i] !== "" && whiteList.includes(reqObjKey[i])) {

                        Array.isArray(reqObjValue[i]) ? 
                            query[reqObjKey[i]] = { $in: reqObjValue[i] } 
                            : 
                            query[reqObjKey[i]] = reqObjValue[i]

                }
            };
        };

        setQuery();

        if (Object.keys(query).length === 0){
            return res.status(400).json({message: "Please input search parameters"});
        }

        const searchArray = await ticket
            .find(query)
            .populate({path: 'createdBy', select: '-jobTitle -password'})
            .populate({path: 'assignedTo', select: '-jobTitle -password'})
            .populate({path: 'departmentId', select: 'name _id'})
            .limit(limit * 1)
            .skip((page -1 ) * limit)
            .sort({createdAt: -1});

        const count = await ticket.countDocuments(query);

        return res.status(200).json({message: "Search complete", results: searchArray, totalPages: Math.ceil(count / limit), currentPage: page});

    } catch (e) {
        console.error('Error processing: ', e);
        return res.status(500).send("Internal server error");
    }
};

// Hardcoding for now, will come back to this and look into sending everything via url params 
// and converting to key value array map over for scalability
const ticketCountForViews = async (req, res) => {
    try {

        const teamConditional = req.user.role === 'Admin' ? [{
                $match: {
                    companyId: new mongoose.Types.ObjectId(req.user.companyId),
                    status: {$ne: 'Closed'}
                }},
                {
                    $count: 'ticketCount'
                }
        ] : [{
            $match: {
                companyId: new mongoose.Types.ObjectId(req.user.companyId),
                departmentId: new mongoose.Types.ObjectId(req.user.departmentId),
                status: {$ne: 'Closed'}
            }},
            {
                $count: 'ticketCount'
            }
        ];

        const closedConditional = req.user.role === 'Admin' ? [{
                $match: {
                    companyId: new mongoose.Types.ObjectId(req.user.companyId),
                    status: {$eq: 'Closed'}
                }},
                {
                    $count: 'ticketCount'
                }
        ] : [{
            $match: {
                companyId: new mongoose.Types.ObjectId(req.user.companyId),
                departmentId: new mongoose.Types.ObjectId(req.user.departmentId),
                status: {$eq: 'Closed'}
            }},
            {
                $count: 'ticketCount'
            }
        ];

        // aggregation
        const counts = await ticket.aggregate().facet({
            team: teamConditional,
            assigned: [{
                $match: {
                    companyId: new mongoose.Types.ObjectId(req.user.companyId),
                    assignedTo: new mongoose.Types.ObjectId(req.user.id),
                    status: {$ne: 'Closed'}
                }
                
            }, 
            {
                $count: 'ticketCount'
            }],
            raisedByUser: [{
                $match: {
                    companyId: new mongoose.Types.ObjectId(req.user.companyId),
                    createdBy: new mongoose.Types.ObjectId(req.user.id),
                    status: {$ne: 'Closed'}
                }
            }, 
            {
                $count: 'ticketCount'
            }],
            closed: closedConditional
        }).option({skipTenant: true}).exec();

        return res.status(200).json({message: 'Ticket counts calculated', ticketCounts: counts})

    } catch (e) {
        console.log(e);
        return res.status(500).json({message: `Internal server error: ${e}`});
    };
};


const ticketGetById = async (req, res) => {
    try {
        const id = req.params.id;
        const foundTicket = await ticket.findById(id)
            .populate({path: 'createdBy', select: '-jobTitle -password'})
            .populate({path: 'assignedTo', select: '-jobTitle -password'})
            .populate({path: 'followers', select: 'firstName lastName'})
            .populate({path: 'departmentId', select: 'name _id'})
            .exec();

        if (!foundTicket) return res.status(404).json({message: `Ticket with ID ${id} not found`});

            return res.status(200).json(foundTicket);

    } catch (e) {
        console.log('Error fetching: ', e);
        res.status(500).send(`Internal server error. Error: ${e}`);
    }
};


const ticketUpdateMeta = async (req, res) => {
        try {

        const id = req.params.id;
        const ticketToUpdate = await ticket.findById(id);
        if (!ticketToUpdate) return res.status(404).json({message: 'Ticket not found'});

        const userId = new mongoose.Types.ObjectId(req.user.id);

        const { status, assignedTo, followers } = req.body;
        
        if (req.user.department === ticketToUpdate.departmentId || req.user.role === 'Admin') {
            if (status) ticketToUpdate.status = status;
            if (assignedTo) ticketToUpdate.assignedTo = assignedTo;
        } else {
            return res.status(403).json({message: "You don't have permission to edit these fields"})
        }

        let newFollowers = [];

        if (followers) {
            followers.forEach((person) => {
                if (!ticketToUpdate.followers.includes(person)) {
                    ticketToUpdate.followers.push(person);
                    newFollowers.push(person);
                }
            })
        };

        await ticketToUpdate.save();

        if(status) {
            ticketNotify({
                updateType: "ticketStatusUpdated",
                ticket: ticketToUpdate,
                initiator: {
                    mongoId: userId
                }
            });
        }
        if(assignedTo) {
            ticketNotify({
                updateType: "ticketAssigneeUpdated",
                ticket: ticketToUpdate,
                initiator: {
                    mongoId: userId
                }
            });
        }
        if(newFollowers.length > 0) {
            ticketNotify({
                updateType: "newFollowerAdded",
                ticket: {...ticketToUpdate.toObject(), followers: newFollowers},
                initiator: {
                    mongoId: userId
                }
            });
        }

        return res.status(200).json({ticket: ticketToUpdate, message: `Ticket #${ticketToUpdate._id} updated!`});     
 
    } catch (e) {
        console.error('Error processing: ', e);
        res.status(500).send('Internal server error');
    }
};

const followTicket = async (req, res) => {
    try {
        const id = req.params.id;
        const ticketToUpdate = await ticket.findById(id);

        if (!ticketToUpdate) return res.status(404).json({message: 'Ticket not found'});

        const { follower } = req.body;

        ticketToUpdate.followers = follower;

        await ticketToUpdate.save();

        return res.status(200).json({ticket: ticketToUpdate, message: `Ticket #${ticketToUpdate._id} updated!`});
    } catch (e) {
        console.error(e)
        res.status(500).send('Internal server error');
    }
};

const addTicketComment = async (req, res) => {
    try {
        
        const id = req.params.id;

        const targetTicket = await ticket.findById(id)
        .populate({path: "followers", select: "_id"});

        if (!targetTicket)
            return res.status(404).json({message: "Ticket not found"});

        // I'll assume uploadedFiles and mentions are arrays
        let { bodyText, uploadedFiles, mentions } = req.body;
        const postedBy = req.user.id;

        if (Array.isArray(uploadedFiles) && uploadedFiles.length !==0) {
            const sanitisedFiles = uploadedFiles.map(file => ({
                fileName: file.fileName,
                fileUrl: file.fileUrl,
                fileType: file.fileType
            }));

            uploadedFiles = sanitisedFiles;
        } else {
            uploadedFiles = [];
        };

        if (Array.isArray(mentions) && mentions.length !==0) {
            const sanitisedMentions = mentions.map(mention => {
                if(mongoose.isObjectIdOrHexString(mention)) {
                    return mention
                };
            });

            mentions = sanitisedMentions;

            const count = await user.countDocuments({_id: { $in: mentions } });

            if(mentions.length !== count && mentions.length !== 0) 
                return res.status(400).json({message: "1 or more mentioned users don't exist. Please refresh the page and re-tag users."});

            mentions.forEach((person) => {
                const id = new mongoose.Types.ObjectId(person);
                if(!targetTicket.followers.includes(id)) {
                    targetTicket.followers.push(id);    
                }
            })

        } else {
            mentions = [];
        };

        const commentPayload = {
            companyId: req.user.companyId,
            ticketId: id,
            postedBy: postedBy,
            bodyText: bodyText,
            mentions: mentions,
            attachments: uploadedFiles
        };

        const newComment = new comments(commentPayload);
        await targetTicket.save();
        await newComment.save();

        ticketNotify({
            ticket: targetTicket,
            comment: newComment,
            initiator: {
                mongoId: postedBy
            },
            updateType: "commentAddedNoTag" 
        });

        if(mentions.length > 0) {
            ticketNotify({
                ticket: targetTicket,
                comment: newComment,
                initiator: {
                    mongoId: postedBy
                },
                updateType: "commentAddedTagged" 
            });
        }

        return res.status(201).json({message: "Comment added", comment: newComment});

    } catch (e) {
        console.log(e);
        return res.status(500).send('Internal server error');
    }
};

const getComments = async (req, res) => {
    try {
        const { page = 1, limit = 10 } = req.query;
        const ticketId = req.params.id;

        const commentArray = await comments.find({ticketId: ticketId})
            .limit(limit * 1)
            .skip((page -1 ) * limit)
            .sort({createdAt: -1})
            .populate({path: 'postedBy', select: 'firstName lastName'});

        const count = await comments.countDocuments({ticketId: ticketId});

        return res.status(200).json({message: "Search complete", results: commentArray, totalPages: Math.ceil(count / limit), currentPage: page,});

    } catch (e) {
        console.log(e);
        return res.status(500).send('Internal server error');
    }
};

export {
    ticketCreate,
    ticketGetAll,
    ticketGetById,
    ticketCountForViews,
    ticketUpdateMeta,
    ticketSearch,
    addTicketComment,
    getComments,
    followTicket,
    getRequestedByUser
};
import mongoose from 'mongoose';
const { Schema, SchemaTypes, model } = mongoose;
import { auditPlugin } from '../mongoPlugins/plugins.js';

const departmentSchema = new Schema({

    companyId: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: true
    },

    name: {
        type: String,
        required: true,
        trim: true
    },

    ticketTypes: [{
        typeName: { type: String, required: true },
        fields: [{
            name: {type: String, required: false},
            expectedType: {type: String, required: false},
            toolTipText: {type: String, required: false},
            dataSource: {type: String, required: false},
            required: {type: Boolean, required: false}
        }],
}],

    config: {
        assignmentStrategy: {
            type: String,
            enum: ['Load Balance', 'Manual'],
            required: true
        }
    }
}, { timestamps: true });

departmentSchema.plugin(auditPlugin);
departmentSchema.index({ companyId: 1, name: 1 }, { unique: true });

const department = mongoose.model('Department', departmentSchema);

export {
    department
};
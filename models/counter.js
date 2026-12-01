import mongoose from 'mongoose';
const { Schema, SchemaTypes, model } = mongoose;
import { auditPlugin } from '../mongoPlugins/plugins.js';

const newCounter = new Schema({

    companyId: {
        type: Schema.Types.ObjectId,
        ref: 'Company',
        required: true
    },

    modelName: {
        type: String,
        enum: ['Ticket'],
        required: true,
    },

    sequenceValue: {
        type: Number,
        default: 0,
        required: true,
    }
});

newCounter.plugin(auditPlugin)
newCounter.index({ companyId: 1, modelName: 1 }, { unique: true })

const counter = mongoose.model('Counter', newCounter);
export {
    counter
}
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');

// Ensure database directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

class Collection {
  constructor(name) {
    this.name = name;
    this.filePath = path.join(DATA_DIR, `${name}.json`);
    this.data = [];
    this.load();
  }

  load() {
    try {
      if (fs.existsSync(this.filePath)) {
        const fileContent = fs.readFileSync(this.filePath, 'utf8');
        this.data = JSON.parse(fileContent);
      } else {
        this.data = [];
        this.save();
      }
    } catch (error) {
      console.error(`Error loading database collection "${this.name}":`, error);
      this.data = [];
    }
  }

  save() {
    try {
      fs.writeFileSync(this.filePath, JSON.stringify(this.data, null, 2), 'utf8');
    } catch (error) {
      console.error(`Error saving database collection "${this.name}":`, error);
    }
  }

  insert(item) {
    const newItem = {
      id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ...item
    };
    this.data.push(newItem);
    this.save();
    return newItem;
  }

  find(filterFn) {
    if (typeof filterFn === 'function') {
      return this.data.filter(filterFn);
    }
    if (typeof filterFn === 'object' && filterFn !== null) {
      return this.data.filter(item => {
        return Object.entries(filterFn).every(([key, val]) => item[key] === val);
      });
    }
    return [...this.data];
  }

  findOne(filterFn) {
    if (typeof filterFn === 'function') {
      return this.data.find(filterFn) || null;
    }
    if (typeof filterFn === 'object' && filterFn !== null) {
      return this.data.find(item => {
        return Object.entries(filterFn).every(([key, val]) => item[key] === val);
      });
    }
    return null;
  }

  findById(id) {
    return this.data.find(item => item.id === id) || null;
  }

  update(id, updates) {
    const index = this.data.findIndex(item => item.id === id);
    if (index === -1) return null;

    const updatedItem = {
      ...this.data[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    
    // Prevent modification of critical fields
    delete updatedItem.id;
    delete updatedItem.createdAt;
    
    // Ensure we keep the original ID and createdAt
    updatedItem.id = id;
    updatedItem.createdAt = this.data[index].createdAt;

    this.data[index] = updatedItem;
    this.save();
    return updatedItem;
  }

  delete(id) {
    const index = this.data.findIndex(item => item.id === id);
    if (index === -1) return false;
    this.data.splice(index, 1);
    this.save();
    return true;
  }
}

const db = {
  users: new Collection('users'),
  tasks: new Collection('tasks')
};

module.exports = db;

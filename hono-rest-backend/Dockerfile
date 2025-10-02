# Use Node.js 18 Alpine image
FROM node:20-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci

# Copy source code
COPY . .

# Build the application (if there's a build step)
RUN npm run build || echo "No build script found, skipping..."

# Expose port
EXPOSE 3001

# Command to run
CMD ["npm", "run", "dev"]
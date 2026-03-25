# Deployment Guide

This project uses a dual environment setup with automatic deployments via GitHub Actions.

## Environments

### Test Environment
- **URL**: roads.crazedlab.top
- **Branch**: `main`
- **Database**: `roadsgg_test` (on postgres-dev container)
- **Container**: `roadsgg_test_app`
- **Directory**: `/opt/roads.gg-test`

### Production Environment
- **URL**: roads.gg
- **Branch**: `production`
- **Database**: `roadsgg` (on postgres-prod container)
- **Container**: `roadsgg_prod_app`
- **Directory**: `/opt/roads.gg`

---

## Deployment Workflow

### 1. Test Deployment (Automatic)
Push to `main` branch automatically deploys to test:

```bash
git add .
git commit -m "Your changes"
git push origin main
```

This triggers the test deployment automatically via GitHub Actions.

### 2. Production Deployment (Automatic)
Merge `main` into `production` to deploy to production:

```bash
# First, make sure main is up to date and tested
git checkout production
git merge main
git push origin production
```

This triggers the production deployment automatically via GitHub Actions.

---

## Initial Server Setup

### 1. Create Test Directory
```bash
sudo mkdir -p /opt/roads.gg-test
sudo chown $USER:$USER /opt/roads.gg-test
cd /opt/roads.gg-test
git clone https://github.com/YOUR_USERNAME/roads.gg.git .
git checkout main
```

### 2. Create Test Environment File
```bash
cd /opt/roads.gg-test
cp .env.test.example .env
nano .env  # Edit with your test environment variables
```

Key test environment variables:
```env
DOMAIN=roads.crazedlab.top
DATABASE_URL=postgres://username:password@postgres-dev:5432/roadsgg_test
SESSION_SECRET=your-random-secret-here
PUBLIC_MAPBOX_KEY=pk.your_mapbox_key
ADMIN_EMAIL=admin@roads.gg
ADMIN_PASSWORD=your-secure-password
```

### 3. Create Test Database
```bash
# Connect to your postgres-dev container
docker exec -it postgres-dev psql -U postgres

# Create test database
CREATE DATABASE roadsgg_test;
\q
```

### 4. Setup Production Directory (if not already done)
```bash
sudo mkdir -p /opt/roads.gg
sudo chown $USER:$USER /opt/roads.gg
cd /opt/roads.gg
git clone https://github.com/YOUR_USERNAME/roads.gg.git .
git checkout production
```

### 5. Create Production Environment File
```bash
cd /opt/roads.gg
cp .env.production.example .env
nano .env  # Edit with your production environment variables
```

### 6. Setup Nginx Configs
```bash
# Test environment
sudo ln -s /opt/roads.gg-test/nginx/sites/roads.crazedlab.top.conf /etc/nginx/sites-enabled/

# Production environment
sudo ln -s /opt/roads.gg/nginx/sites/roads.gg.conf /etc/nginx/sites-enabled/

# Test nginx config
sudo nginx -t

# Reload nginx
sudo systemctl reload nginx
```

### 7. Get SSL Certificates
```bash
# Test environment
sudo certbot certonly --nginx -d roads.crazedlab.top

# Production environment (if not already done)
sudo certbot certonly --nginx -d roads.gg -d www.roads.gg
```

### 8. Initial Deployment

**Test:**
```bash
cd /opt/roads.gg-test
docker compose -f docker-compose.test.yml build
docker compose -f docker-compose.test.yml up -d
```

**Production:**
```bash
cd /opt/roads.gg
docker compose -f docker-compose.prod.yml build
docker compose -f docker-compose.prod.yml up -d
```

---

## Docker Compose Files

- `docker-compose.test.yml` - Test environment configuration
- `docker-compose.prod.yml` - Production environment configuration
- `docker-compose.yml` - Legacy file (can be removed after migration)

---

## Monitoring Deployments

### View GitHub Actions
Go to: `https://github.com/YOUR_USERNAME/roads.gg/actions`

### View Container Logs

**Test:**
```bash
docker logs roadsgg_test_app -f
```

**Production:**
```bash
docker logs roadsgg_prod_app -f
```

### Check Running Containers
```bash
docker ps | grep roadsgg
```

### Restart Containers

**Test:**
```bash
cd /opt/roads.gg-test
docker compose -f docker-compose.test.yml restart
```

**Production:**
```bash
cd /opt/roads.gg
docker compose -f docker-compose.prod.yml restart
```

---

## Troubleshooting

### Deployment Failed
1. Check GitHub Actions logs
2. SSH into server and check container logs
3. Verify environment variables in `.env` file
4. Check database connectivity

### Database Connection Issues
```bash
# Test database connection
docker exec -it roadsgg_test_app node -e "require('pg').Client({connectionString: process.env.DATABASE_URL}).connect().then(() => console.log('Connected')).catch(e => console.error(e))"
```

### Nginx Issues
```bash
# Test nginx config
sudo nginx -t

# View nginx error logs
sudo tail -f /var/log/nginx/error.log

# Reload nginx
sudo systemctl reload nginx
```

### Photo Upload Issues
```bash
# Check photo storage volume
docker volume ls | grep photo

# Check permissions inside container
docker exec roadsgg_test_app ls -la /app/storage/photos
```

---

## Manual Deployment (Emergency)

If GitHub Actions fails, you can deploy manually:

**Test:**
```bash
ssh your-server
cd /opt/roads.gg-test
git pull origin main
docker compose -f docker-compose.test.yml build --no-cache
docker compose -f docker-compose.test.yml down
docker compose -f docker-compose.test.yml up -d
```

**Production:**
```bash
ssh your-server
cd /opt/roads.gg
git pull origin production
docker compose -f docker-compose.prod.yml build --no-cache
docker compose -f docker-compose.prod.yml down
docker compose -f docker-compose.prod.yml up -d
```

---

## Network Configuration

Both environments connect to the `web` network for Traefik reverse proxy integration:

```bash
# Create network if it doesn't exist
docker network create web
```

---

## Volumes

Each environment has its own photo storage volume:
- Test: `photo_storage_test`
- Production: `photo_storage_prod`

To backup/restore volumes:
```bash
# Backup
docker run --rm -v photo_storage_prod:/data -v $(pwd):/backup alpine tar czf /backup/photos-backup.tar.gz /data

# Restore
docker run --rm -v photo_storage_prod:/data -v $(pwd):/backup alpine tar xzf /backup/photos-backup.tar.gz -C /
```

---

## Rollback

### Test Environment
```bash
cd /opt/roads.gg-test
git log --oneline  # Find the commit to rollback to
git reset --hard COMMIT_HASH
docker compose -f docker-compose.test.yml build --no-cache
docker compose -f docker-compose.test.yml up -d
```

### Production Environment
```bash
cd /opt/roads.gg
git log --oneline
git reset --hard COMMIT_HASH
docker compose -f docker-compose.prod.yml build --no-cache
docker compose -f docker-compose.prod.yml up -d
```

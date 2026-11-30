# AWS EC2 deployment

This records the class demonstration deployment of Endpoint Monitor from the repository's `dev` branch on November 29, 2026. The deployed application was reachable at `http://18.191.188.80:8080/` while the EC2 instance and the foreground Node.js process were running. The address is an automatically assigned public IPv4 address and can change if the instance is stopped and started again.

## EC2 configuration

1. In the AWS EC2 console, select the `us-east-2` region and launch one instance named `devops-project-2`.
2. Choose the Amazon Linux 2023 x86_64 AMI and the `t3.micro` instance type.
3. Select the `devops-project-3` SSH key pair, enable automatic assignment of a public IPv4 address, and use one 8 GiB `gp3` root volume.
4. Create a security group with SSH (TCP port 22) allowed from **My IP**. Add a Custom TCP rule for port **8080**, also from **My IP**, so the browser can reach the application during the demonstration. If the client IP changes, update these source rules in the EC2 security group.
5. Launch the instance. For this deployment, the instance ID was `i-03b4cf4db62dba91e` and the public DNS name was `ec2-18-191-188-80.us-east-2.compute.amazonaws.com`.

## Install and verify the application

From a local terminal in the directory containing the downloaded `devops-project-3.pem` private key, connect to the instance:

```sh
ssh -i "devops-project-3.pem" ec2-user@ec2-18-191-188-80.us-east-2.compute.amazonaws.com
```

On the instance, install Git and Node.js 20, clone `dev`, and install the application's dependencies from the `app` directory, which contains `package-lock.json`:

```sh
sudo dnf install -y git nodejs20 nodejs20-npm
git clone --single-branch --branch dev https://github.com/universityofwestgeorgia/COMP4420-PROJECT2-FALL2026.git ~/endpoint-monitor
cd ~/endpoint-monitor/app
node --version
npm ci
npm run build
```

The Node.js version reported on the instance was `v20.20.2`; `npm run build` passed. The initial `npm test` could not load the downloaded `sqlite3` native binary because it required `GLIBC_2.38`, which was unavailable on this Amazon Linux installation. Install build tools and rebuild `sqlite3` locally on the instance:

```sh
sudo dnf install -y gcc-c++ make python3
npm rebuild sqlite3 --build-from-source
npm test
```

The rebuild succeeded, and the final test run passed **25 of 25 tests**.

## Start and check the deployed app

From `~/endpoint-monitor/app` on the instance:

```sh
npm start
```

Keep this SSH session open while demonstrating the app. Open `http://18.191.188.80:8080/` in the browser. The projects page showed saved projects, and the project detail page showed successful manual GET checks for routes on the student's sites. The screenshots in the README show both pages with the address visible and the EC2 instance with its public IP and DNS name.

The application stores its SQLite data in `app/data/monitor.db` on the instance; this directory is ignored by Git. The server was run in the SSH foreground for the demonstration. Closing that session stops the server, and stopping the EC2 instance makes the URL unavailable. This deployment did not configure a persistent service or HTTPS.

## Evidence and cleanup

- [Projects page with deployed URL](projects-page-ec2.png)
- [Project detail with route check results and deployed URL](project-detail-checks-ec2.png)
- [EC2 instance with public address](ec2-instance-details.png)

After all required evidence has been captured and submitted, terminate the EC2 instance and remove any unneeded cloud resources to avoid further charges. Terminating the instance deletes its local SQLite data unless a separate backup is made.

AI assistance: Codex drafted this guide from the student's EC2 configuration, terminal output, and screenshots. The student performed the deployment and verification commands.

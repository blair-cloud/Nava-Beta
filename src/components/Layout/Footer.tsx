import React from "react";
import { MapPin, Phone, Mail, ExternalLink } from "lucide-react";
const Footer: React.FC = () => {
  return (
    <footer className="bg-card border-t border-card-border mt-12">
      {/* Main Footer Content */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {/* Contact Information */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">
              Contact Information
            </h3>
            <div className="space-y-3">
              <div className="flex items-center space-x-3 text-muted-foreground">
                <Phone className="w-5 h-5 text-primary" />
                <div>
                  <p className="font-medium">Phone</p>
                  <p className="text-sm">+250 782 63 7318</p>
                </div>
              </div>
              <div className="flex items-center space-x-3 text-muted-foreground">
                <Mail className="w-5 h-5 text-primary" />
                <div>
                  <p className="font-medium">Email</p>
                  <p className="text-sm">info@kepler.org</p>
                </div>
              </div>
            </div>
          </div>

          {/* Location */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">Location</h3>
            <div className="flex items-start space-x-3 text-muted-foreground">
              <MapPin className="w-5 h-5 text-primary mt-1" />
              <div>
                <p className="font-medium">Campus Address</p>
                <p className="text-sm">KG 29 Ave 16</p>
                <p className="text-sm">Kigali, Rwanda</p>
              </div>
            </div>
          </div>

          {/* Quick Links */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold text-foreground">
              Quick Links
            </h3>
            <div className="space-y-2">
              <a
                href="https://kepler.org"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center space-x-2 text-muted-foreground hover:text-primary transition-colors"
              >
                <span>Kepler University</span>
              </a>
              <a
                href="#"
                className="flex items-center space-x-2 text-muted-foreground hover:text-primary transition-colors"
              >
                <span>Student Portal</span>
              </a>
              <a
                href="#"
                className="flex items-center space-x-2 text-muted-foreground hover:text-primary transition-colors"
              >
                <span>Faculty Resources</span>
              </a>
              <a
                href="#"
                className="flex items-center space-x-2 text-muted-foreground hover:text-primary transition-colors"
              >
                <span>IT Support</span>
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Copyright Bar */}
      <div className="bg-secondary border-t border-border">
        <div className="container mx-auto px-4 py-3">
          <div className="text-center text-sm text-muted-foreground">
            © 2025 Nava System. All rights reserved.
          </div>
        </div>
      </div>
    </footer>
  );
};
export default Footer;

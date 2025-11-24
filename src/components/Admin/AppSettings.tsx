import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Upload, Palette, Save, RotateCcw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';

const AppSettings: React.FC = () => {
  const { toast } = useToast();
  const [primaryColor, setPrimaryColor] = useState('#2d7a2d'); // Default Kepler green
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [loading, setLoading] = useState(true);

  // Load current settings from database
  useEffect(() => {
    loadCurrentSettings();
  }, []);

  const loadCurrentSettings = async () => {
    try {
      const { data, error } = await supabase
        .from('app_settings')
        .select('*')
        .maybeSingle();

      if (error) throw error;

      if (data) {
        setPrimaryColor(data.primary_color || '#2d7a2d');
        // Apply the loaded color immediately
        updateThemeColor(data.primary_color || '#2d7a2d');
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleColorChange = (color: string) => {
    setPrimaryColor(color);
    // Apply the color change to CSS variables
    updateThemeColor(color);
  };

  const updateThemeColor = (color: string) => {
    // Convert hex to HSL for CSS variables
    const hsl = hexToHsl(color);
    const root = document.documentElement;
    
    root.style.setProperty('--primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`);
    root.style.setProperty('--primary-light', `${hsl.h} ${Math.max(hsl.s - 15, 0)}% ${Math.min(hsl.l + 10, 100)}%`);
    root.style.setProperty('--primary-dark', `${hsl.h} ${Math.min(hsl.s + 15, 100)}% ${Math.max(hsl.l - 10, 0)}%`);
    root.style.setProperty('--ring', `${hsl.h} ${hsl.s}% ${hsl.l}%`);
  };

  const hexToHsl = (hex: string) => {
    const r = parseInt(hex.slice(1, 3), 16) / 255;
    const g = parseInt(hex.slice(3, 5), 16) / 255;
    const b = parseInt(hex.slice(5, 7), 16) / 255;

    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;

    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      switch (max) {
        case r: h = (g - b) / d + (g < b ? 6 : 0); break;
        case g: h = (b - r) / d + 2; break;
        case b: h = (r - g) / d + 4; break;
      }
      h /= 6;
    }

    return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
  };

  const handleLogoUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      if (file.size > 2 * 1024 * 1024) { // 2MB limit
        toast({
          title: "File too large",
          description: "Please select an image smaller than 2MB.",
          variant: "destructive"
        });
        return;
      }

      if (!file.type.startsWith('image/')) {
        toast({
          title: "Invalid file type",
          description: "Please select an image file.",
          variant: "destructive"
        });
        return;
      }

      setLogoFile(file);
      const reader = new FileReader();
      reader.onload = (e) => {
        setLogoPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const saveSettings = async () => {
    try {
      setLoading(true);

      // First check if settings exist
      const { data: existingSettings } = await supabase
        .from('app_settings')
        .select('*')
        .maybeSingle();

      let result;
      if (existingSettings) {
        // Update existing settings
        result = await supabase
          .from('app_settings')
          .update({
            primary_color: primaryColor,
            logo_url: logoFile ? logoFile.name : existingSettings.logo_url
          })
          .eq('id', existingSettings.id);
      } else {
        // Insert new settings
        result = await supabase
          .from('app_settings')
          .insert({
            primary_color: primaryColor,
            logo_url: logoFile ? logoFile.name : null
          });
      }

      if (result.error) throw result.error;

      toast({
        title: "Settings Saved",
        description: "Your app settings have been saved successfully.",
      });
    } catch (error: any) {
      console.error('Error saving settings:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to save settings.",
        variant: "destructive"
      });
    } finally {
      setLoading(false);
    }
  };

  const resetToDefaults = async () => {
    const defaultColor = '#2d7a2d';
    setPrimaryColor(defaultColor);
    updateThemeColor(defaultColor);
    setLogoFile(null);
    setLogoPreview('');
    
    try {
      // Update database with defaults
      const { data: existingSettings } = await supabase
        .from('app_settings')
        .select('*')
        .maybeSingle();

      if (existingSettings) {
        await supabase
          .from('app_settings')
          .update({
            primary_color: defaultColor,
            logo_url: null
          })
          .eq('id', existingSettings.id);
      }

      toast({
        title: "Settings Reset",
        description: "App settings have been reset to defaults.",
      });
    } catch (error: any) {
      console.error('Error resetting settings:', error);
      toast({
        title: "Error",
        description: "Failed to reset settings.",
        variant: "destructive"
      });
    }
  };

  const presetColors = [
    { name: 'Kepler Green', color: '#2d7a2d' },
    { name: 'Ocean Blue', color: '#1e40af' },
    { name: 'Royal Purple', color: '#7c3aed' },
    { name: 'Crimson Red', color: '#dc2626' },
    { name: 'Forest Green', color: '#16a34a' },
    { name: 'Amber Gold', color: '#d97706' }
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="w-5 h-5" />
            Brand & Theme Settings
          </CardTitle>
          <CardDescription>
            Customize the appearance and branding of your Kepler College Campus Intelligence application.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Logo Upload Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Custom Logo</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <label className="text-sm font-medium">Upload Logo</label>
                <div className="flex items-center gap-3">
                  <Input
                    type="file"
                    accept="image/*"
                    onChange={handleLogoUpload}
                    className="flex-1"
                  />
                  <Button variant="outline" size="sm">
                    <Upload className="w-4 h-4" />
                  </Button>
                </div>
                <p className="text-sm text-muted-foreground">
                  Recommended: PNG or SVG format, max 2MB
                </p>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-medium">Preview</label>
                <div className="border border-border rounded-lg p-4 bg-muted/50 min-h-[100px] flex items-center justify-center">
                  {logoPreview ? (
                    <img 
                      src={logoPreview} 
                      alt="Logo preview" 
                      className="max-h-16 max-w-full object-contain"
                    />
                  ) : (
                    <div className="text-center text-muted-foreground">
                      <div className="w-12 h-12 bg-primary/20 rounded-lg mx-auto mb-2 flex items-center justify-center">
                        <Upload className="w-6 h-6" />
                      </div>
                      <span className="text-sm">Current: Kepler Logo</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Color Theme Section */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Primary Theme Color</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <label className="text-sm font-medium">Custom Color</label>
                <div className="flex items-center gap-3">
                  <Input
                    type="color"
                    value={primaryColor}
                    onChange={(e) => handleColorChange(e.target.value)}
                    className="w-16 h-10 p-1 cursor-pointer"
                  />
                  <Input
                    type="text"
                    value={primaryColor}
                    onChange={(e) => handleColorChange(e.target.value)}
                    className="flex-1 font-mono"
                    placeholder="#2d7a2d"
                  />
                </div>
              </div>
              <div className="space-y-3">
                <label className="text-sm font-medium">Preview</label>
                <div className="flex gap-2">
                  <div 
                    className="w-12 h-10 rounded border" 
                    style={{ backgroundColor: primaryColor }}
                  ></div>
                  <div className="flex-1 space-y-1">
                    <div className="h-2 rounded" style={{ backgroundColor: primaryColor }}></div>
                    <div className="h-2 rounded w-3/4" style={{ backgroundColor: primaryColor, opacity: 0.7 }}></div>
                    <div className="h-2 rounded w-1/2" style={{ backgroundColor: primaryColor, opacity: 0.4 }}></div>
                  </div>
                </div>
              </div>
            </div>

            {/* Preset Colors */}
            <div className="space-y-3">
              <label className="text-sm font-medium">Preset Colors</label>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {presetColors.map((preset) => (
                  <Button
                    key={preset.name}
                    variant="outline"
                    className="justify-start gap-2 h-auto p-3"
                    onClick={() => handleColorChange(preset.color)}
                  >
                    <div 
                      className="w-6 h-6 rounded border" 
                      style={{ backgroundColor: preset.color }}
                    ></div>
                    <div className="text-left">
                      <div className="font-medium text-sm">{preset.name}</div>
                      <div className="text-xs text-muted-foreground font-mono">{preset.color}</div>
                    </div>
                    {primaryColor === preset.color && (
                      <Badge variant="secondary" className="ml-auto">Current</Badge>
                    )}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t">
            <Button onClick={saveSettings} className="flex-1">
              <Save className="w-4 h-4 mr-2" />
              Save Settings
            </Button>
            <Button variant="outline" onClick={resetToDefaults} className="flex-1">
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Defaults
            </Button>
          </div>

          {/* Information Panel */}
          <div className="bg-muted/50 p-4 rounded-lg">
            <h4 className="font-medium mb-2">Theme Application</h4>
            <p className="text-sm text-muted-foreground mb-2">
              Changes to the theme color are applied instantly across the entire application. The following elements are affected:
            </p>
            <ul className="text-sm text-muted-foreground space-y-1 list-disc list-inside">
              <li>Navigation bar and buttons</li>
              <li>Status indicators and badges</li>
              <li>Links and interactive elements</li>
              <li>Room status colors on the map</li>
              <li>Progress bars and loading indicators</li>
            </ul>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AppSettings;
import 'zone.js';
import { bootstrapApplication } from '@angular/platform-browser';
import './styles/global.css';
import { AppRoot } from './app/app';
import { appConfig } from './app/app.config';

bootstrapApplication(AppRoot, appConfig).catch((err) => console.error(err));

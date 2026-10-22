import {
  Alert02Icon,
  AlertCircleIcon,
  ArrowDown01Icon,
  ArrowLeft01Icon,
  ArrowRight01Icon,
  ArrowUp01Icon,
  ArrowUpRight01Icon,
  Calendar03Icon,
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  ComputerIcon as ComputerDef,
  Copy01Icon,
  HelpCircleIcon,
  InformationCircleIcon,
  Loading03Icon,
  Moon02Icon,
  Remove01Icon,
  Search01Icon,
  Sun03Icon,
  Tick02Icon,
  UnfoldMoreIcon,
} from "@hugeicons/core-free-icons"
import { icon } from "./icon"

// The handful of structural glyphs the package's own components render. This file lives in
// `lib/` rather than `components/` so the `"./*"` wildcard export, which maps into
// `components/`, never exposes it.

export const ArrowUpRightIcon = icon(ArrowUpRight01Icon, "ArrowUpRightIcon")
export const CalendarIcon = icon(Calendar03Icon, "CalendarIcon")
export const CheckIcon = icon(Tick02Icon, "CheckIcon")
export const ChevronDownIcon = icon(ArrowDown01Icon, "ChevronDownIcon")
export const ChevronLeftIcon = icon(ArrowLeft01Icon, "ChevronLeftIcon")
export const ChevronRightIcon = icon(ArrowRight01Icon, "ChevronRightIcon")
export const ChevronUpIcon = icon(ArrowUp01Icon, "ChevronUpIcon")
export const ChevronsUpDownIcon = icon(UnfoldMoreIcon, "ChevronsUpDownIcon")
export const CircleAlertIcon = icon(AlertCircleIcon, "CircleAlertIcon")
export const CircleCheckIcon = icon(CheckmarkCircle02Icon, "CircleCheckIcon")
export const CircleHelpIcon = icon(HelpCircleIcon, "CircleHelpIcon")
export const CircleXIcon = icon(CancelCircleIcon, "CircleXIcon")
export const ComputerIcon = icon(ComputerDef, "ComputerIcon")
export const CopyIcon = icon(Copy01Icon, "CopyIcon")
export const DashIcon = icon(Remove01Icon, "DashIcon")
export const InfoIcon = icon(InformationCircleIcon, "InfoIcon")
export const LoaderIcon = icon(Loading03Icon, "LoaderIcon")
export const MoonIcon = icon(Moon02Icon, "MoonIcon")
export const SearchIcon = icon(Search01Icon, "SearchIcon")
export const SunIcon = icon(Sun03Icon, "SunIcon")
export const TriangleAlertIcon = icon(Alert02Icon, "TriangleAlertIcon")
export const XIcon = icon(Cancel01Icon, "XIcon")
